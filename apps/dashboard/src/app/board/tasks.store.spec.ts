import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TaskCategory, TaskDto, TaskStatus } from '@taskhive/data';
import { TasksStore } from './tasks.store';

function makeTask(overrides: Partial<TaskDto> = {}): TaskDto {
  return {
    id: 'id-1',
    title: 'Task',
    description: '',
    status: TaskStatus.Todo,
    category: TaskCategory.Work,
    sortOrder: 1,
    organizationId: 'org-1',
    organizationName: 'Orbit HQ',
    createdById: 'user-1',
    createdByName: 'Owner',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('TasksStore', () => {
  let store: InstanceType<typeof TasksStore>;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        TasksStore,
      ],
    });
    store = TestBed.inject(TasksStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function seed(tasks: TaskDto[]): Promise<void> {
    const loaded = store.load();
    http.expectOne('/api/tasks').flush(tasks);
    await loaded;
  }

  it('groups tasks into status columns sorted by order', async () => {
    await seed([
      makeTask({ id: 'a', status: TaskStatus.Todo, sortOrder: 2 }),
      makeTask({ id: 'b', status: TaskStatus.Todo, sortOrder: 1 }),
      makeTask({ id: 'c', status: TaskStatus.Done, sortOrder: 1 }),
    ]);

    const columns = store.columns();
    const todo = columns.find((c) => c.status === TaskStatus.Todo)!;
    expect(todo.tasks.map((t) => t.id)).toEqual(['b', 'a']);
    expect(
      columns.find((c) => c.status === TaskStatus.Done)!.tasks
    ).toHaveLength(1);
  });

  it('filters by status, category, and search text', async () => {
    await seed([
      makeTask({ id: 'a', title: 'Alpha', category: TaskCategory.Work }),
      makeTask({
        id: 'b',
        title: 'Beta',
        category: TaskCategory.Personal,
        status: TaskStatus.Done,
      }),
    ]);

    store.setFilter({ category: TaskCategory.Personal });
    expect(store.visibleTasks().map((t) => t.id)).toEqual(['b']);

    store.setFilter({ category: 'all', search: 'alph' });
    expect(store.visibleTasks().map((t) => t.id)).toEqual(['a']);

    store.setFilter({ search: '', status: TaskStatus.Done });
    expect(store.visibleTasks().map((t) => t.id)).toEqual(['b']);
  });

  it('computes completion counts across all tasks regardless of filters', async () => {
    await seed([
      makeTask({ id: 'a', status: TaskStatus.Todo }),
      makeTask({ id: 'b', status: TaskStatus.Done }),
      makeTask({ id: 'c', status: TaskStatus.Done }),
    ]);
    store.setFilter({ status: TaskStatus.Todo });

    const completion = store.completion();
    expect(completion.total).toBe(3);
    expect(completion.counts[TaskStatus.Done]).toBe(2);
  });

  it('moves a task optimistically and keeps the server result', async () => {
    await seed([makeTask({ id: 'a', status: TaskStatus.Todo })]);

    const move = store.moveTo('a', TaskStatus.Done);
    // Optimistic update is visible before the request resolves.
    expect(store.tasks()[0].status).toBe(TaskStatus.Done);

    const req = http.expectOne('/api/tasks/a');
    expect(req.request.method).toBe('PUT');
    req.flush(makeTask({ id: 'a', status: TaskStatus.Done, sortOrder: 5 }));
    await move;

    expect(store.tasks()[0].status).toBe(TaskStatus.Done);
    expect(store.tasks()[0].sortOrder).toBe(5);
  });

  it('rolls back an optimistic move when the server rejects it', async () => {
    await seed([makeTask({ id: 'a', status: TaskStatus.Todo })]);

    const move = store.moveTo('a', TaskStatus.Done);
    expect(store.tasks()[0].status).toBe(TaskStatus.Done);

    http
      .expectOne('/api/tasks/a')
      .flush('Forbidden', { status: 403, statusText: 'Forbidden' });
    await move;

    expect(store.tasks()[0].status).toBe(TaskStatus.Todo);
    expect(store.error()).toBe('Could not move task');
  });

  it('restores the list when a delete fails', async () => {
    await seed([makeTask({ id: 'a' }), makeTask({ id: 'b' })]);

    const remove = store.remove('a');
    expect(store.tasks().map((t) => t.id)).toEqual(['b']);

    http
      .expectOne('/api/tasks/a')
      .flush('Forbidden', { status: 403, statusText: 'Forbidden' });
    await remove;

    expect(store.tasks().map((t) => t.id).sort()).toEqual(['a', 'b']);
  });

  it('reports success and stores the created task', async () => {
    await seed([]);
    const create = store.create({ title: 'New' });
    http.expectOne('/api/tasks').flush(makeTask({ id: 'new', title: 'New' }));

    expect(await create).toBe(true);
    expect(store.tasks().map((t) => t.id)).toEqual(['new']);
    expect(store.error()).toBeNull();
  });

  it('reports failure and records an error when create fails', async () => {
    await seed([]);
    const create = store.create({ title: 'New' });
    http
      .expectOne('/api/tasks')
      .flush('Nope', { status: 500, statusText: 'Server Error' });

    expect(await create).toBe(false);
    expect(store.tasks()).toEqual([]);
    expect(store.error()).toBe('Could not save the task');
  });

  it('reports failure and leaves the task unchanged when update fails', async () => {
    await seed([makeTask({ id: 'a', title: 'Original' })]);
    const update = store.update('a', { title: 'Changed' });
    http
      .expectOne('/api/tasks/a')
      .flush('Forbidden', { status: 403, statusText: 'Forbidden' });

    expect(await update).toBe(false);
    expect(store.tasks()[0].title).toBe('Original');
    expect(store.error()).toBe('Could not save the task');
  });
});
