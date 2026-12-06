import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { QueryIssuesDto } from '../issues/dto/query-issues.dto.js';
import { CreateIssueDto } from '../issues/dto/create-issue.dto.js';
import { UpdateIssueDto } from '../issues/dto/update-issue.dto.js';
import { UpdateStatusDto } from '../issues/dto/update-status.dto.js';
import { GetKanbanBoardDto } from '../kanban/dto/get-kanban-board.dto.js';
import { MoveKanbanIssueDto } from '../kanban/dto/move-kanban-issue.dto.js';
import { UpdateKanbanStatusDto } from '../kanban/dto/update-kanban-status.dto.js';
import { SearchQueryDto } from '../search/dto/search-query.dto.js';
import { QueryProjectsDto } from '../projects/dto/query-projects.dto.js';
import { QueryUsersDto } from '../users/dto/query-users.dto.js';
import { QueryEpicsDto } from '../epics/dto/query-epics.dto.js';
import { QueryActivityDto } from '../activity/dto/query-activity.dto.js';
import { CreateSprintDto } from '../sprints/dto/create-sprint.dto.js';
import { ApplyFilterQueryDto } from '../saved-filters/dto/apply-filter-query.dto.js';
import { CreateAttachmentDto } from '../attachments/dto/create-attachment.dto.js';
import { ActivityEventResponseDto } from '../activity/dto/activity-event-response.dto.js';
import { ActivityFeedResponseDto } from '../activity/dto/activity-feed-response.dto.js';
import { AttachmentResponseDto } from '../attachments/dto/attachment-response.dto.js';
import { EpicStatus, IssueStatus, IssueType, Priority, SupportLevel } from '@prisma/client';

describe('Backend DTO Transform & Validation', () => {
  it('should transform and validate QueryIssuesDto filters and ALL sentinel values', async () => {
    const dto = plainToInstance(QueryIssuesDto, {
      status: 'In Progress',
      priority: 'High',
      supportLevel: 'l2',
      isEscalated: 'true',
      page: '2',
      limit: '25',
    });
    expect(dto.status).toBe(IssueStatus.In_Progress);
    expect(dto.priority).toBe(Priority.High);
    expect(dto.supportLevel).toBe(SupportLevel.L2);
    expect(dto.isEscalated).toBe(true);
    expect(dto.page).toBe(2);
    expect(dto.limit).toBe(25);
    expect(await validate(dto)).toHaveLength(0);

    const allDto = plainToInstance(QueryIssuesDto, {
      status: 'ALL',
      priority: 'ALL',
      supportLevel: 'ALL',
      isEscalated: 'false',
    });
    expect(allDto.status).toBeUndefined();
    expect(allDto.priority).toBeUndefined();
    expect(allDto.supportLevel).toBeUndefined();
    expect(allDto.isEscalated).toBe(false);
  });

  it('should transform CreateIssueDto, UpdateIssueDto, UpdateStatusDto, and Kanban DTOs', async () => {
    const createIssue = plainToInstance(CreateIssueDto, {
      projectId: 'proj-1',
      title: 'Fix login bug',
      type: IssueType.Bug,
      priority: Priority.High,
      supportLevel: SupportLevel.L1,
      status: 'To Do',
    });
    expect(createIssue.status).toBe(IssueStatus.To_Do);

    const updateIssue = plainToInstance(UpdateIssueDto, { status: 'Blocked' });
    expect(updateIssue.status).toBe(IssueStatus.Blocked);

    const updateStatus = plainToInstance(UpdateStatusDto, { status: 'In Review' });
    expect(updateStatus.status).toBe(IssueStatus.In_Review);

    const board = plainToInstance(GetKanbanBoardDto, {
      priority: 'ALL',
      status: 'Testing / QA',
      supportLevel: 'l1',
      limit: '100',
      page: '1',
    });
    expect(board.priority).toBeUndefined();
    expect(board.status).toBe(IssueStatus.Testing);
    expect(board.supportLevel).toBe(SupportLevel.L1);

    const boardAll = plainToInstance(GetKanbanBoardDto, { status: 'ALL', supportLevel: 'ALL' });
    expect(boardAll.status).toBeUndefined();
    expect(boardAll.supportLevel).toBeUndefined();

    const move = plainToInstance(MoveKanbanIssueDto, { status: 'Resolved' });
    expect(move.status).toBe(IssueStatus.Resolved);

    const kanbanStatus = plainToInstance(UpdateKanbanStatusDto, { status: 'Closed' });
    expect(kanbanStatus.status).toBe(IssueStatus.Closed);
  });

  it('should transform Search, Projects, Users, Epics, Activity, Sprint, Filter, and Attachment DTOs', async () => {
    const search = plainToInstance(SearchQueryDto, {
      q: '  crash  ',
      search: '  api ',
      type: 'ISSUES',
      projectId: ' INB ',
      project: ' INB ',
      limit: '15',
      page: '2',
    });
    expect(search.q).toBe('crash');
    expect(search.type).toBe('issues');
    expect(search.limit).toBe(15);

    const searchDefault = plainToInstance(SearchQueryDto, { type: '' });
    expect(searchDefault.type).toBe('all');

    const proj = plainToInstance(QueryProjectsDto, { page: '1', limit: '20' });
    expect(proj.page).toBe(1);

    const users = plainToInstance(QueryUsersDto, { page: '2', limit: '10' });
    expect(users.page).toBe(2);

    const epics = plainToInstance(QueryEpicsDto, { status: 'In Progress', page: '1', limit: '10' });
    expect(epics.status).toBe(EpicStatus.In_Progress);

    const epicsAll = plainToInstance(QueryEpicsDto, { status: 'To Do' });
    expect(epicsAll.status).toBe(EpicStatus.To_Do);

    const act = plainToInstance(QueryActivityDto, { limit: '10', page: '1' });
    expect(act.limit).toBe(10);

    const sprint = plainToInstance(CreateSprintDto, {
      projectId: 'proj-1',
      name: 'Sprint 1',
      startDate: '2026-11-01',
      endDate: '2026-11-15',
      status: 'active',
    });
    expect(sprint.status).toBe('active');

    const filterQuery = plainToInstance(ApplyFilterQueryDto, { filterId: 'f1' });
    expect(filterQuery.filterId).toBe('f1');

    const attDto = plainToInstance(CreateAttachmentDto, {
      filename: 'log.txt',
      fileType: 'text/plain',
      fileSize: 120,
    });
    expect(await validate(attDto)).toHaveLength(0);

    expect(new ActivityEventResponseDto()).toBeDefined();
    expect(new ActivityFeedResponseDto()).toBeDefined();
    expect(new AttachmentResponseDto()).toBeDefined();
  });
});
