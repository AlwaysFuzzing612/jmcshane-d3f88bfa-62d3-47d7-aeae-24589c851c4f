import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { AuthenticatedUser, TaskDto } from '@taskhive/data';
import { CurrentUser, RequirePermissions } from '@taskhive/auth/nest';
import { CreateTaskDto, TaskQueryDto, UpdateTaskDto } from './task.dtos';
import { TasksService } from './tasks.service';

@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @RequirePermissions('task:read')
  list(
    @CurrentUser() user: AuthenticatedUser,
    @Query() filters: TaskQueryDto
  ): Promise<TaskDto[]> {
    return this.tasksService.list(user, filters);
  }

  @Post()
  @RequirePermissions('task:create')
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: CreateTaskDto
  ): Promise<TaskDto> {
    return this.tasksService.create(user, payload);
  }

  @Put(':id')
  @RequirePermissions('task:update')
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body() payload: UpdateTaskDto
  ): Promise<TaskDto> {
    return this.tasksService.update(user, taskId, payload);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('task:delete')
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) taskId: string
  ): Promise<void> {
    return this.tasksService.remove(user, taskId);
  }
}
