import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, StreamableFile } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { Readable } from 'stream';
import { AttachmentsController, UploadedMulterFile } from './attachments.controller';
import { AttachmentsService, AuthenticatedUser } from './attachments.service';

describe('AttachmentsController', () => {
  let controller: AttachmentsController;
  let attachmentsService: {
    uploadAttachment: jest.Mock;
    listAttachments: jest.Mock;
    getAttachmentMetadata: jest.Mock;
    getDownloadStream: jest.Mock;
    deleteAttachment: jest.Mock;
  };

  const mockUser: AuthenticatedUser = {
    id: 'user-1',
    email: 'admin@example.com',
    role: UserRole.Admin,
  };

  const mockAttachmentDto = {
    id: 'att-1',
    issueId: 'issue-1',
    filename: 'report.pdf',
    fileType: 'application/pdf',
    fileSize: 128,
    uploadDate: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    attachmentsService = {
      uploadAttachment: jest.fn(),
      listAttachments: jest.fn(),
      getAttachmentMetadata: jest.fn(),
      getDownloadStream: jest.fn(),
      deleteAttachment: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AttachmentsController],
      providers: [
        {
          provide: AttachmentsService,
          useValue: attachmentsService,
        },
      ],
    }).compile();

    controller = module.get<AttachmentsController>(AttachmentsController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('uploadAttachment', () => {
    it('should throw BadRequestException when file is missing', async () => {
      await expect(
        controller.uploadAttachment('issue-1', undefined, mockUser),
      ).rejects.toThrow(BadRequestException);
    });

    it('should delegate file upload to AttachmentsService', async () => {
      const file: UploadedMulterFile = {
        fieldname: 'file',
        originalname: 'report.pdf',
        encoding: '7bit',
        mimetype: 'application/pdf',
        size: 128,
        buffer: Buffer.from('%PDF-1.4'),
      };
      attachmentsService.uploadAttachment.mockResolvedValue(mockAttachmentDto);

      const result = await controller.uploadAttachment('issue-1', file, mockUser);

      expect(attachmentsService.uploadAttachment).toHaveBeenCalledWith(
        'issue-1',
        {
          originalname: 'report.pdf',
          buffer: file.buffer,
          size: 128,
        },
        mockUser,
      );
      expect(result).toEqual(mockAttachmentDto);
    });
  });

  describe('listAttachments', () => {
    it('should return attachments for an issue', async () => {
      attachmentsService.listAttachments.mockResolvedValue([mockAttachmentDto]);

      const result = await controller.listAttachments('issue-1');

      expect(attachmentsService.listAttachments).toHaveBeenCalledWith('issue-1');
      expect(result).toEqual([mockAttachmentDto]);
    });
  });

  describe('getAttachmentMetadata', () => {
    it('should return attachment metadata by id', async () => {
      attachmentsService.getAttachmentMetadata.mockResolvedValue(mockAttachmentDto);

      const result = await controller.getAttachmentMetadata('att-1');

      expect(attachmentsService.getAttachmentMetadata).toHaveBeenCalledWith('att-1');
      expect(result).toEqual(mockAttachmentDto);
    });
  });

  describe('downloadAttachment', () => {
    it('should set security/download headers and return StreamableFile', async () => {
      const stream = Readable.from(['hello']);
      attachmentsService.getDownloadStream.mockResolvedValue({
        stream,
        filename: 'my report.pdf',
        fileType: 'application/pdf',
        fileSize: 5,
      });

      const res: any = { set: jest.fn() };
      const result = await controller.downloadAttachment('att-1', res);

      expect(attachmentsService.getDownloadStream).toHaveBeenCalledWith('att-1');
      expect(res.set).toHaveBeenCalledWith({
        'Content-Type': 'application/pdf',
        'Content-Disposition': 'attachment; filename="my%20report.pdf"',
        'Content-Length': '5',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600',
      });
      expect(result).toBeInstanceOf(StreamableFile);
    });
  });

  describe('deleteAttachment', () => {
    it('should delegate deletion to AttachmentsService', async () => {
      const response = { message: 'Deleted', id: 'att-1', success: true };
      attachmentsService.deleteAttachment.mockResolvedValue(response);

      const result = await controller.deleteAttachment('issue-1', 'att-1', mockUser);

      expect(attachmentsService.deleteAttachment).toHaveBeenCalledWith(
        'issue-1',
        'att-1',
        mockUser,
      );
      expect(result).toEqual(response);
    });
  });
});
