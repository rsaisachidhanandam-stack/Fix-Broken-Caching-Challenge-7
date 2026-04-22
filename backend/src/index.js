const express = require('express');
const { PrismaClient } = require('@prisma/client');
const cors = require('cors');
const cacheService = require('./cacheService');

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// Namespaced cache keys
const CACHE_KEYS = {
  TASKS_LIST: 'tasks:list',
  TASK_ID: (id) => `tasks:id:${id}`,
};

// GET /tasks
app.get('/tasks', async (req, res, next) => {
  try {
    const cacheKey = CACHE_KEYS.TASKS_LIST;
    const cachedTasks = cacheService.get(cacheKey);

    if (cachedTasks) {
      console.log('Serving tasks from cache');
      return res.status(200).json(cachedTasks);
    }

    const tasks = await prisma.task.findMany();
    
    // Cache the result (not the promise) with TTL
    cacheService.set(cacheKey, tasks);
    
    res.status(200).json(tasks);
  } catch (err) {
    next(err); // Forward to central error handler
  }
});

// GET /tasks/:id
app.get('/tasks/:id', async (req, res, next) => {
  const { id } = req.params;
  const taskId = parseInt(id);

  if (isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }

  try {
    const cacheKey = CACHE_KEYS.TASK_ID(taskId);
    const cachedTask = cacheService.get(cacheKey);

    if (cachedTask) {
      console.log(`Serving task ${taskId} from cache`);
      return res.status(200).json(cachedTask);
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Cache ONLY valid responses
    cacheService.set(cacheKey, task);
    
    res.status(200).json(task);
  } catch (err) {
    next(err);
  }
});

// POST /tasks
app.post('/tasks', async (req, res, next) => {
  const { title, description, price } = req.body;

  if (!title || !description || price === undefined) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    const newTask = await prisma.task.create({
      data: { title, description, price: parseFloat(price) }
    });

    // Invalidate tasks list cache because data has changed
    cacheService.delete(CACHE_KEYS.TASKS_LIST);
    
    res.status(201).json(newTask); // Correct status code 201 Created
  } catch (err) {
    next(err);
  }
});

// DELETE /tasks/:id
app.delete('/tasks/:id', async (req, res, next) => {
  const { id } = req.params;
  const taskId = parseInt(id);

  if (isNaN(taskId)) {
    return res.status(400).json({ error: 'Invalid task ID' });
  }

  try {
    await prisma.task.delete({
      where: { id: taskId }
    });

    // Invalidate both the list and the specific item cache
    cacheService.delete(CACHE_KEYS.TASKS_LIST);
    cacheService.delete(CACHE_KEYS.TASK_ID(taskId));
    
    res.status(204).send(); // Correct status code 204 No Content
  } catch (err) {
    // If record not found, Prisma might throw. Handle it or let error handler handle it.
    if (err.code === 'P2025') {
        return res.status(404).json({ error: 'Task not found' });
    }
    next(err);
  }
});

// Central Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: err.message
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Stable Server running on http://localhost:${PORT}`);
});
