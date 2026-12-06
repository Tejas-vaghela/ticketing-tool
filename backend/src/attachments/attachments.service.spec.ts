import { Test, TestingModule } from '@nestjs/testing';
import { AttachmentsService } from './attachments.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from './storage/storage.service';
import {
  BadRequestException,
  UnsupportedMediaTypeException,
  PayloadTooLargeException,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';

describe('AttachmentsService', () => {
  let service: AttachmentsService;
  let prisma: any;
  let storageService: any;

  const adminUser = {
    id: 'user-1',
    email: 'admin@example.com',
    role: UserRole.Admin,
  };

  beforeEach(async () => {
    prisma = {
      attachment: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      },
      issue: {
        findUnique: jest.fn(),
      },
      activityEvent: {
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    storageService = {
      writeFile: jest.fn().mockResolvedValue('/mock/path/file.png'),
      unlinkFile: jest.fn().mockResolvedValue(true),
      getFilePath: jest.fn().mockReturnValue('/mock/path/file.png'),
      ensureFileLocally: jest.fn().mockResolvedValue('/mock/path/file.png'),
      fileExists: jest.fn().mockReturnValue(true),
      sanitizeFilename: jest.fn().mockImplementation((fn: string) => fn),
      createReadStream: jest.fn().mockReturnValue({ pipe: jest.fn() }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttachmentsService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
        {
          provide: StorageService,
          useValue: storageService,
        },
      ],
    }).compile();

    service = module.get<AttachmentsService>(AttachmentsService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('file validation & uploadAttachment', () => {
    it('should reject missing or empty file buffer', async () => {
      await expect(
        service.uploadAttachment('issue-1', undefined as any, adminUser),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'empty.txt', buffer: Buffer.alloc(0), size: 0 },
          adminUser,
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject blocked executable or missing file extensions', async () => {
      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'malware.exe', buffer: Buffer.from('malicious'), size: 9 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'noext', buffer: Buffer.from('abc'), size: 3 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'script.unknownext', buffer: Buffer.from('abc'), size: 3 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);
    });

    it('should reject files exceeding maximum size limit', async () => {
      const mockFile = {
        originalname: 'huge_file.png',
        buffer: Buffer.alloc(26 * 1024 * 1024),
        size: 26 * 1024 * 1024,
      };

      await expect(
        service.uploadAttachment('issue-1', mockFile, adminUser),
      ).rejects.toThrow(PayloadTooLargeException);
    });

    it('should reject spoofed binary headers across supported binary formats', async () => {
      const cases: Array<{ name: string; buf: Buffer }> = [
        { name: 'fake.png', buf: Buffer.from('not-png') },
        { name: 'fake.jpg', buf: Buffer.from('not-jpg') },
        { name: 'fake.gif', buf: Buffer.from('not-gif') },
        { name: 'fake.webp', buf: Buffer.from('not-webp-data') },
        { name: 'fake.pdf', buf: Buffer.from('not-pdf') },
        { name: 'fake.zip', buf: Buffer.from('not-zip') },
        { name: 'fake.gz', buf: Buffer.from('no') },
        { name: 'fake.7z', buf: Buffer.from('not-7z') },
        { name: 'short.tar', buf: Buffer.from('short') },
        { name: 'bad.tar', buf: Buffer.alloc(265, 0x41) },
      ];

      for (const c of cases) {
        await expect(
          service.uploadAttachment(
            'issue-1',
            { originalname: c.name, buffer: c.buf, size: c.buf.length },
            adminUser,
          ),
        ).rejects.toThrow(UnsupportedMediaTypeException);
      }
    });

    it('should reject executable signatures, null bytes, invalid UTF-8, and invalid JSON in text files', async () => {
      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'pe.txt', buffer: Buffer.from([0x4d, 0x5a, 0x90]), size: 3 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'elf.log', buffer: Buffer.from([0x7f, 0x45, 0x4c, 0x46]), size: 4 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'null.txt', buffer: Buffer.from([0x41, 0x00, 0x42]), size: 3 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          {
            originalname: 'badutf.txt',
            buffer: Buffer.from([0xef, 0xbf, 0xbd, 0x41]),
            size: 4,
          },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'broken.json', buffer: Buffer.from('{bad-json'), size: 9 },
          adminUser,
        ),
      ).rejects.toThrow(UnsupportedMediaTypeException);
    });

    it('should accept valid binary and text signatures and upload successfully', async () => {
      const tarBuf = Buffer.alloc(265, 0);
      Buffer.from('ustar').copy(tarBuf, 257);

      const validFiles: Array<{ name: string; buf: Buffer; mime: string }> = [
        {
          name: 'img.png',
          buf: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
          mime: 'image/png',
        },
        { name: 'img.jpeg', buf: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), mime: 'image/jpeg' },
        { name: 'anim.gif', buf: Buffer.from('GIF89a'), mime: 'image/gif' },
        {
          name: 'pic.webp',
          buf: Buffer.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]),
          mime: 'image/webp',
        },
        { name: 'doc.pdf', buf: Buffer.from('%PDF-1.7'), mime: 'application/pdf' },
        {
          name: 'doc.docx',
          buf: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
          mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        },
        { name: 'arc.gz', buf: Buffer.from([0x1f, 0x8b, 0x08]), mime: 'application/gzip' },
        {
          name: 'arc.7z',
          buf: Buffer.from([0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]),
          mime: 'application/x-7z-compressed',
        },
        { name: 'arc.tar', buf: tarBuf, mime: 'application/x-tar' },
        { name: 'data.json', buf: Buffer.from('{"ok":true}'), mime: 'application/json' },
        { name: 'notes.txt', buf: Buffer.from('plain text log'), mime: 'text/plain' },
      ];

      for (const vf of validFiles) {
        const uploadDate = new Date();
        prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', projectId: 'proj-1' });
        prisma.$transaction.mockResolvedValue([
          {
            id: 'c123',
            issueId: 'issue-1',
            filename: vf.name,
            fileType: vf.mime,
            fileSize: vf.buf.length,
            uploadDate,
          },
          {},
        ]);

        const res = await service.uploadAttachment(
          'issue-1',
          { originalname: vf.name, buffer: vf.buf, size: vf.buf.length },
          adminUser,
        );

        expect(res.fileType).toBe(vf.mime);
        expect(res.filename).toBe(vf.name);
      }
    });

    it('should throw NotFoundException if parent issue does not exist', async () => {
      prisma.issue.findUnique.mockResolvedValue(null);

      await expect(
        service.uploadAttachment(
          'missing-issue',
          { originalname: 'note.txt', buffer: Buffer.from('hello'), size: 5 },
          adminUser,
        ),
      ).rejects.toThrow(NotFoundException);
    });

    it('should rethrow storage write errors without creating DB record', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', projectId: 'proj-1' });
      storageService.writeFile.mockRejectedValue(new Error('Storage unavailable'));

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'note.txt', buffer: Buffer.from('hello'), size: 5 },
          adminUser,
        ),
      ).rejects.toThrow('Storage unavailable');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should rollback physical file if Prisma transaction fails', async () => {
      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1', projectId: 'proj-1' });
      storageService.writeFile.mockResolvedValue('/mock/path/rollback.txt');
      prisma.$transaction.mockRejectedValue(new Error('DB constraint error'));

      await expect(
        service.uploadAttachment(
          'issue-1',
          { originalname: 'note.txt', buffer: Buffer.from('hello'), size: 5 },
          adminUser,
        ),
      ).rejects.toThrow('DB constraint error');

      expect(storageService.unlinkFile).toHaveBeenCalledWith('/mock/path/rollback.txt');
    });
  });

  describe('listAttachments & getAttachmentMetadata', () => {
    it('should return attachments for an issue', async () => {
      const mockAttachment = {
        id: 'att-1',
        filename: 'report.pdf',
        fileSize: 1024,
        fileType: 'application/pdf',
        issueId: 'issue-1',
        uploadDate: new Date(),
      };

      prisma.issue.findUnique.mockResolvedValue({ id: 'issue-1' });
      prisma.attachment.findMany.mockResolvedValue([mockAttachment]);

      const result = await service.listAttachments('issue-1');

      expect(result).toHaveLength(1);
      expect(result[0].filename).toBe('report.pdf');
    });

    it('should throw NotFoundException if issue does not exist', async () => {
      prisma.issue.findUnique.mockResolvedValue(null);
      await expect(service.listAttachments('invalid-issue')).rejects.toThrow(NotFoundException);
    });

    it('should return metadata for an existing attachment and throw if not found', async () => {
      const mockAtt = {
        id: 'att-1',
        issueId: 'issue-1',
        filename: 'report.pdf',
        fileType: 'application/pdf',
        fileSize: 1024,
        uploadDate: new Date(),
      };
      prisma.attachment.findUnique.mockResolvedValueOnce(mockAtt);

      const meta = await service.getAttachmentMetadata('att-1');
      expect(meta).toEqual(mockAtt);

      prisma.attachment.findUnique.mockResolvedValueOnce(null);
      await expect(service.getAttachmentMetadata('missing')).rejects.toThrow(NotFoundException);
    });
  });

  describe('getDownloadStream', () => {
    it('should throw NotFoundException when attachment record or physical file is missing', async () => {
      prisma.attachment.findUnique.mockResolvedValueOnce(null);
      await expect(service.getDownloadStream('missing')).rejects.toThrow(NotFoundException);

      prisma.attachment.findUnique.mockResolvedValueOnce({
        id: 'att-1',
        filename: 'missing.pdf',
        fileType: 'application/pdf',
        fileSize: 100,
      });
      storageService.fileExists.mockReturnValueOnce(false);

      await expect(service.getDownloadStream('att-1')).rejects.toThrow(NotFoundException);
    });

    it('should return readable stream and file metadata when file exists', async () => {
      const mockStream = { pipe: jest.fn() };
      prisma.attachment.findUnique.mockResolvedValue({
        id: 'att-1',
        filename: 'report.pdf',
        fileType: 'application/pdf',
        fileSize: 100,
      });
      storageService.ensureFileLocally.mockResolvedValue('/mock/path/att-1_report.pdf');
      storageService.fileExists.mockReturnValue(true);
      storageService.createReadStream.mockReturnValue(mockStream);

      const result = await service.getDownloadStream('att-1');
      expect(result).toEqual({
        stream: mockStream,
        filename: 'report.pdf',
        fileType: 'application/pdf',
        fileSize: 100,
      });
    });
  });

  describe('deleteAttachment & deleteFilesForIssue', () => {
    it('should throw NotFoundException when attachment is missing or belongs to another issue', async () => {
      prisma.attachment.findUnique.mockResolvedValueOnce(null);
      await expect(service.deleteAttachment('issue-1', 'att-1', adminUser)).rejects.toThrow(
        NotFoundException,
      );

      prisma.attachment.findUnique.mockResolvedValueOnce({
        id: 'att-1',
        issueId: 'other-issue',
      });
      await expect(service.deleteAttachment('issue-1', 'att-1', adminUser)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should allow Admin and Project_Manager to delete and warn if physical unlink returns false', async () => {
      const mockAttachment = {
        id: 'att-1',
        filename: 'report.pdf',
        issueId: 'issue-1',
        issue: { projectId: 'proj-1' },
      };

      prisma.attachment.findUnique.mockResolvedValue(mockAttachment);
      prisma.$transaction.mockResolvedValue([mockAttachment, {}]);
      storageService.unlinkFile.mockResolvedValueOnce(true).mockResolvedValueOnce(false);

      const adminRes = await service.deleteAttachment('issue-1', 'att-1', adminUser);
      expect(adminRes.success).toBe(true);

      const pmRes = await service.deleteAttachment('issue-1', 'att-1', {
        id: 'pm-1',
        email: 'pm@example.com',
        role: UserRole.Project_Manager,
      });
      expect(pmRes.success).toBe(true);
      expect(storageService.unlinkFile).toHaveBeenCalledTimes(2);
    });

    it('should prevent non-admin and non-PM from deleting an attachment', async () => {
      prisma.attachment.findUnique.mockResolvedValue({
        id: 'att-1',
        filename: 'report.pdf',
        issueId: 'issue-1',
      });

      await expect(
        service.deleteAttachment('issue-1', 'att-1', {
          id: 'user-2',
          email: 'dev@example.com',
          role: UserRole.Developer,
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('should unlink every file in deleteFilesForIssue', async () => {
      storageService.getFilePath
        .mockReturnValueOnce('/tmp/a1')
        .mockReturnValueOnce('/tmp/a2');

      await service.deleteFilesForIssue([
        { id: 'a1', filename: 'one.txt' },
        { id: 'a2', filename: 'two.png' },
      ]);

      expect(storageService.unlinkFile).toHaveBeenCalledWith('/tmp/a1');
      expect(storageService.unlinkFile).toHaveBeenCalledWith('/tmp/a2');
    });
  });
});
