import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AuditOutcome,
  AuthenticatedUser,
  CreateTaskPayload,
  TaskCategory,
  TaskDto,
  TaskListFilters,
  TaskStatus,
  UpdateTaskPayload,
} from '@taskhive/data';
import { accessibleOrgIds } from '@taskhive/auth';
import { Organization, Task } from '../entities';
import { AuditService } from '../audit/audit.service';

function toTaskDto(task: Task): TaskDto {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    category: task.category,
    sortOrder: task.sortOrder,
    organizationId: task.organizationId,
    organizationName: task.organization?.name ?? '',
    createdById: task.createdById ?? '',
    createdByName: task.createdBy?.displayName ?? 'Former member',
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private readonly taskRepository: Repository<Task>,
    @InjectRepository(Organization)
    private readonly organizationRepository: Repository<Organization>,
    private readonly auditService: AuditService
  ) {}

  /**
   * Organizations whose tasks the user may touch: their own plus its
   * children. Every read and write in this service goes through this list.
   */
  private async scopeFor(user: AuthenticatedUser): Promise<string[]> {
    const orgs = await this.organizationRepository.find({
      select: { id: true, parentId: true },
    });
    return accessibleOrgIds(user.organization.id, orgs);
  }

  async list(
    user: AuthenticatedUser,
    filters: TaskListFilters
  ): Promise<TaskDto[]> {
    const scope = await this.scopeFor(user);
    const query = this.taskRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.organization', 'organization')
      .leftJoinAndSelect('task.createdBy', 'creator')
      .where('task.organizationId IN (:...scope)', { scope })
      .orderBy('task.sortOrder', 'ASC')
      .addOrderBy('task.createdAt', 'ASC');

    if (filters.status) {
      query.andWhere('task.status = :status', { status: filters.status });
    }
    if (filters.category) {
      query.andWhere('task.category = :category', {
        category: filters.category,
      });
    }
    if (filters.search) {
      query.andWhere(
        '(LOWER(task.title) LIKE :search OR LOWER(task.description) LIKE :search)',
        { search: `%${filters.search.toLowerCase()}%` }
      );
    }

    const tasks = await query.getMany();
    return tasks.map(toTaskDto);
  }

  async create(
    user: AuthenticatedUser,
    payload: CreateTaskPayload
  ): Promise<TaskDto> {
    const status = payload.status ?? TaskStatus.Todo;
    const lastPosition = await this.taskRepository.maximum('sortOrder', {
      organizationId: user.organization.id,
      status,
    });

    const task = await this.taskRepository.save(
      this.taskRepository.create({
        title: payload.title,
        description: payload.description ?? '',
        status,
        category: payload.category ?? TaskCategory.Other,
        sortOrder: (lastPosition ?? 0) + 1,
        createdById: user.id,
        organizationId: user.organization.id,
      })
    );

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'task:create',
      resourceType: 'task',
      resourceId: task.id,
      outcome: AuditOutcome.Allowed,
      detail: task.title,
    });

    return this.reload(task.id);
  }

  async update(
    user: AuthenticatedUser,
    taskId: string,
    payload: UpdateTaskPayload
  ): Promise<TaskDto> {
    const task = await this.findInScope(user, taskId, 'task:update');

    task.title = payload.title ?? task.title;
    task.description = payload.description ?? task.description;
    task.status = payload.status ?? task.status;
    task.category = payload.category ?? task.category;
    task.sortOrder = payload.sortOrder ?? task.sortOrder;
    await this.taskRepository.save(task);

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'task:update',
      resourceType: 'task',
      resourceId: task.id,
      outcome: AuditOutcome.Allowed,
      detail: task.title,
    });

    return this.reload(task.id);
  }

  async remove(user: AuthenticatedUser, taskId: string): Promise<void> {
    const task = await this.findInScope(user, taskId, 'task:delete');
    await this.taskRepository.remove(task);

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'task:delete',
      resourceType: 'task',
      resourceId: taskId,
      outcome: AuditOutcome.Allowed,
      detail: task.title,
    });
  }

  /**
   * Loads a task only if it exists inside the caller's organization scope.
   * Out-of-scope ids get the same 404 as missing ones so callers cannot
   * probe which ids exist elsewhere.
   */
  private async findInScope(
    user: AuthenticatedUser,
    taskId: string,
    action: string
  ): Promise<Task> {
    const scope = await this.scopeFor(user);
    const task = await this.taskRepository.findOne({
      where: { id: taskId },
      relations: { organization: true, createdBy: true },
    });

    if (!task || !scope.includes(task.organizationId)) {
      await this.auditService.record({
        actorId: user.id,
        actorEmail: user.email,
        action,
        resourceType: 'task',
        resourceId: taskId,
        outcome: AuditOutcome.Denied,
        detail: 'missing or outside organization scope',
      });
      throw new NotFoundException('Task not found');
    }

    return task;
  }

  private async reload(taskId: string): Promise<TaskDto> {
    const task = await this.taskRepository.findOneOrFail({
      where: { id: taskId },
      relations: { organization: true, createdBy: true },
    });
    return toTaskDto(task);
  }
}
