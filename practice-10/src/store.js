import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

export function createStore() {
  let tasks = seedTasks.map(task => ({ ...task }));
  const categories = seedCategories.map(category => ({ ...category }));
  let nextId = Math.max(...tasks.map(task => task.id)) + 1;

  function reset() {
    tasks = seedTasks.map(task => ({ ...task }));
    nextId = Math.max(...tasks.map(task => task.id)) + 1;
  }

  return {
    listTasks: filters => selectTasks(tasks, filters),
    getTask: id => findTask(tasks, id),
    listCategories: () => categories.map(category => ({ ...category })),
    reset,

    createTask(value) {
      const task = {
        id: nextId,
        title: value.title,
        completed: false,
        priority: value.priority,
        categoryId: value.categoryId,
      };
      nextId += 1;
      tasks.push(task);
      return { ...task };
    },

    updateTask(id, changes) {
      const index = tasks.findIndex(task => task.id === id);
      if (index < 0) return null;
      const updated = { ...tasks[index], ...changes, id };
      tasks[index] = updated;
      return { ...updated };
    },

    deleteTask(id) {
      const index = tasks.findIndex(task => task.id === id);
      if (index < 0) return false;
      tasks.splice(index, 1);
      return true;
    },
  };
}