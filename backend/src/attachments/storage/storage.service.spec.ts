import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import { put, del, get, head } from '@vercel/blob';
import { StorageService } from './storage.service';

jest.mock('@vercel/blob', () => ({
  put: jest.fn(),
  del: jest.fn(),
  get: jest.fn(),
  head: jest.fn(),
}));

describe('StorageService', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  const createService = (configValues: Record<string, string | undefined> = {}) => {
    const configService = {
      get: jest.fn((key: string) => configValues[key]),
    } as unknown as ConfigService;
    return new StorageService(configService);
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    delete process.env.BLOB_READ_WRITE_TOKEN;
    delete process.env.BLOB_ACCESS;
    delete process.env.BLOB_STORE_ID;
    delete process.env.VERCEL_OIDC_TOKEN;
    delete process.env.VERCEL;
  });

  afterAll(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
  });

  describe('onModuleInit', () => {
    it('should create configured storage directory when absent and default to local mode', () => {
      const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(false);
      const mkdirSpy = jest.spyOn(fs, 'mkdirSync').mockImplementation(() => undefined as any);

      const service = createService({ ATTACHMENTS_STORAGE_DIR: '/tmp/custom-attachments' });
      service.onModuleInit();

      expect(existsSpy).toHaveBeenCalledWith(path.resolve('/tmp/custom-attachments'));
      expect(mkdirSpy).toHaveBeenCalledWith(path.resolve('/tmp/custom-attachments'), {
        recursive: true,
      });
      expect(service.getStorageDirectory()).toBe(path.resolve('/tmp/custom-attachments'));
      expect(service.isBlobStorageEnabled()).toBe(false);
    });

    it('should use VERCEL /tmp path when VERCEL=1 and log warning if mkdir throws', () => {
      process.env.VERCEL = '1';
      process.env.VERCEL_OIDC_TOKEN = 'oidc-tok';
      jest.spyOn(fs, 'existsSync').mockReturnValue(false);
      jest.spyOn(fs, 'mkdirSync').mockImplementation(() => {
        throw new Error('Read-only FS');
      });

      const service = createService({ BLOB_ACCESS: 'public' });
      expect(() => service.onModuleInit()).not.toThrow();
      expect(service.getStorageDirectory()).toBe(path.resolve('/tmp', 'attachments'));
      expect(service.isBlobStorageEnabled()).toBe(true);
    });

    it('should detect static blob token and existing local directory', () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);

      const service = createService({
        BLOB_READ_WRITE_TOKEN: 'vercel_blob_rw_token',
        BLOB_ACCESS: 'private',
      });
      service.onModuleInit();

      expect(service.isBlobStorageEnabled()).toBe(true);
    });
  });

  describe('filename sanitization and path safety', () => {
    it('should sanitize special characters and truncate names longer than 100 chars', () => {
      const service = createService();
      expect(service.sanitizeFilename('../../my report (1).pdf')).toBe('my_report__1_.pdf');

      const longName = `${'a'.repeat(120)}.txt`;
      expect(service.sanitizeFilename(longName)).toHaveLength(100);
    });

    it('should generate collision-safe storage keys and resolve file paths inside storageDir', () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const service = createService({ ATTACHMENTS_STORAGE_DIR: './uploads-test' });
      service.onModuleInit();

      expect(service.getStorageKey('att-1/../../bad', 'hello world.txt')).toBe(
        'bad_hello_world.txt',
      );
      const resolved = service.getFilePath('att1', 'doc.pdf');
      expect(resolved.startsWith(path.resolve('./uploads-test'))).toBe(true);
    });

    it('should throw BadRequestException if resolved path escapes storageDir', () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const service = createService({ ATTACHMENTS_STORAGE_DIR: './uploads-test' });
      service.onModuleInit();

      jest.spyOn(service, 'getStorageKey').mockReturnValue('../../escape.txt');
      expect(() => service.getFilePath('id', 'escape.txt')).toThrow(BadRequestException);
    });

    it('should report file existence and createReadStream cleanly', () => {
      const existsSpy = jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const streamSpy = jest
        .spyOn(fs, 'createReadStream')
        .mockReturnValue({ pipe: jest.fn() } as any);

      const service = createService();
      expect(service.fileExists('/tmp/file.txt')).toBe(true);
      expect(existsSpy).toHaveBeenCalledWith('/tmp/file.txt');
      expect(service.createReadStream('/tmp/file.txt')).toEqual({ pipe: expect.any(Function) });
      expect(streamSpy).toHaveBeenCalledWith('/tmp/file.txt');
    });
  });

  describe('writeFile', () => {
    it('should write locally and skip Vercel Blob when blob storage is disabled', async () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const writeSpy = jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);

      const service = createService({ ATTACHMENTS_STORAGE_DIR: './tmp-store' });
      service.onModuleInit();

      const filePath = await service.writeFile('att1', 'note.txt', Buffer.from('abc'));
      expect(writeSpy).toHaveBeenCalledWith(filePath, Buffer.from('abc'));
      expect(put).not.toHaveBeenCalled();
    });

    it('should upload to Vercel Blob even if local disk write fails, and rethrow blob upload errors', async () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      jest.spyOn(fs.promises, 'writeFile').mockRejectedValue(new Error('Disk full'));
      (put as jest.Mock).mockResolvedValue({ url: 'https://blob.example/file' });

      const service = createService({
        ATTACHMENTS_STORAGE_DIR: './tmp-store',
        BLOB_READ_WRITE_TOKEN: 'tok_123',
        BLOB_ACCESS: 'private',
      });
      service.onModuleInit();

      await service.writeFile('att1', 'note.txt', Buffer.from('abc'));
      expect(put).toHaveBeenCalledWith(
        'attachments/att1_note.txt',
        Buffer.from('abc'),
        expect.objectContaining({
          access: 'private',
          addRandomSuffix: false,
          token: 'tok_123',
        }),
      );

      (put as jest.Mock).mockRejectedValueOnce(new Error('Blob network error'));
      await expect(
        service.writeFile('att1', 'note.txt', Buffer.from('abc')),
      ).rejects.toThrow('Blob network error');
    });
  });

  describe('ensureFileLocally', () => {
    it('should return immediately if file already exists on local disk', async () => {
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      const service = createService({ ATTACHMENTS_STORAGE_DIR: './tmp-store' });
      service.onModuleInit();

      const filePath = await service.ensureFileLocally('att1', 'doc.pdf');
      expect(filePath).toContain('att1_doc.pdf');
      expect(get).not.toHaveBeenCalled();
      expect(head).not.toHaveBeenCalled();
    });

    it('should download from private Vercel Blob stream when absent locally', async () => {
      jest
        .spyOn(fs, 'existsSync')
        .mockReturnValueOnce(true) // onModuleInit
        .mockReturnValueOnce(false); // ensureFileLocally
      const writeSpy = jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);
      (get as jest.Mock).mockResolvedValue({
        stream: (async function* () {
          yield Uint8Array.from([1, 2]);
          yield Uint8Array.from([3, 4]);
        })(),
      });

      const service = createService({
        ATTACHMENTS_STORAGE_DIR: './tmp-store',
        BLOB_READ_WRITE_TOKEN: 'tok_priv',
        BLOB_ACCESS: 'private',
      });
      service.onModuleInit();

      const result = await service.ensureFileLocally('att2', 'pic.png');
      expect(get).toHaveBeenCalledWith('attachments/att2_pic.png', {
        access: 'private',
        token: 'tok_priv',
      });
      expect(writeSpy).toHaveBeenCalledWith(result, Buffer.from([1, 2, 3, 4]));
    });

    it('should download from public Vercel Blob URL via head + fetch and handle errors gracefully', async () => {
      process.env.BLOB_STORE_ID = 'store_1';
      jest
        .spyOn(fs, 'existsSync')
        .mockReturnValueOnce(true) // onModuleInit
        .mockReturnValueOnce(false) // first ensureFileLocally
        .mockReturnValueOnce(false); // second ensureFileLocally (error)
      const writeSpy = jest.spyOn(fs.promises, 'writeFile').mockResolvedValue(undefined);
      (head as jest.Mock).mockResolvedValue({ downloadUrl: 'https://cdn.example/pic.png' });
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        arrayBuffer: async () => Uint8Array.from([9, 8, 7]).buffer,
      } as any);

      const service = createService({
        ATTACHMENTS_STORAGE_DIR: './tmp-store',
        BLOB_ACCESS: 'public',
      });
      service.onModuleInit();

      const result = await service.ensureFileLocally('att3', 'pic.png');
      expect(head).toHaveBeenCalledWith('attachments/att3_pic.png', {});
      expect(writeSpy).toHaveBeenCalledWith(result, Buffer.from([9, 8, 7]));

      (head as jest.Mock).mockRejectedValueOnce(new Error('Blob 404'));
      const fallback = await service.ensureFileLocally('att4', 'missing.png');
      expect(fallback).toContain('att4_missing.png');
    });
  });

  describe('unlinkFile', () => {
    it('should remove both local and cloud files and handle missing/failing targets gracefully', async () => {
      jest
        .spyOn(fs, 'existsSync')
        .mockReturnValueOnce(true) // onModuleInit
        .mockReturnValueOnce(true) // unlink #1 exists
        .mockReturnValueOnce(false); // unlink #2 absent
      const unlinkSpy = jest.spyOn(fs.promises, 'unlink').mockResolvedValue(undefined);
      (del as jest.Mock).mockResolvedValue(undefined);

      const service = createService({
        ATTACHMENTS_STORAGE_DIR: './tmp-store',
        BLOB_READ_WRITE_TOKEN: 'tok_123',
      });
      service.onModuleInit();

      expect(await service.unlinkFile('/tmp/att1_a.txt')).toBe(true);
      expect(unlinkSpy).toHaveBeenCalledWith('/tmp/att1_a.txt');
      expect(del).toHaveBeenCalledWith('attachments/att1_a.txt', { token: 'tok_123' });

      (del as jest.Mock).mockRejectedValueOnce(new Error('Blob delete err'));
      expect(await service.unlinkFile('/tmp/absent.txt')).toBe(false);

      // Local unlink throws, blob disabled -> returns false without throwing
      jest.spyOn(fs, 'existsSync').mockReturnValue(true);
      jest.spyOn(fs.promises, 'unlink').mockRejectedValueOnce(new Error('EPERM'));
      const localService = createService({ ATTACHMENTS_STORAGE_DIR: './tmp-store' });
      localService.onModuleInit();
      expect(await localService.unlinkFile('/tmp/locked.txt')).toBe(false);
    });
  });
});
