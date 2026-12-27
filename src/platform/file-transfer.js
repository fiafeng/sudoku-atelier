import { downloadTextFile } from '../core/transfer.js';

const MAX_BACKUP_FILE_BYTES = 8 * 1024 * 1024;
const BACKUP_FILE_PREFIX = 'sudoku-atelier-backup-';

let importSupported = false;
let exportSupported = false;
let importLabel = '选择备份文件';
let exportLabel = '导出备份文件';

// #ifdef H5
importSupported = true;
exportSupported = true;
exportLabel = '下载备份文件';
// #endif

// #ifdef MP-WEIXIN
importSupported = true;
exportSupported = true;
importLabel = '选择微信文件';
exportLabel = '发送备份到微信';
// #endif

// #ifdef APP-PLUS
importSupported = true;
exportSupported = true;
importLabel = '读取下载目录备份';
exportLabel = '保存到下载目录';
// #endif

export const backupFileImportSupported = importSupported;
export const backupFileExportSupported = exportSupported;
export const backupFileImportLabel = importLabel;
export const backupFileExportLabel = exportLabel;

function cancelledError() {
  const error = new Error('已取消选择。');
  error.cancelled = true;
  return error;
}

// #ifdef H5
function chooseH5BackupFile() {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined' || typeof FileReader === 'undefined') {
      reject(new Error('当前浏览器不支持选择备份文件。'));
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '-9999px';
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      input.remove();
      callback(value);
    };
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) {
        finish(reject, cancelledError());
        return;
      }
      if (file.size > MAX_BACKUP_FILE_BYTES) {
        finish(reject, new Error('备份文件超过 8MB，无法读取。'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => finish(resolve, {
        name: file.name || 'backup.json',
        text: String(reader.result || ''),
      });
      reader.onerror = () => finish(reject, new Error('读取备份文件失败。'));
      reader.readAsText(file);
    });
    input.addEventListener('cancel', () => finish(reject, cancelledError()));
    document.body.appendChild(input);
    input.click();
  });
}
// #endif

// #ifdef MP-WEIXIN
function chooseWechatBackupFile() {
  return new Promise((resolve, reject) => {
    if (typeof wx === 'undefined' || !wx.chooseMessageFile) {
      reject(new Error('当前微信版本不支持选择文件。'));
      return;
    }
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['json'],
      success: (result) => {
        const file = result.tempFiles && result.tempFiles[0];
        if (!file) {
          reject(cancelledError());
          return;
        }
        if (file.size > MAX_BACKUP_FILE_BYTES) {
          reject(new Error('备份文件超过 8MB，无法读取。'));
          return;
        }
        const manager = wx.getFileSystemManager();
        manager.readFile({
          filePath: file.path,
          encoding: 'utf8',
          success: (readResult) => resolve({
            name: file.name || 'backup.json',
            text: String(readResult.data || ''),
          }),
          fail: () => reject(new Error('读取微信文件失败。')),
        });
      },
      fail: (error) => {
        if (error && /cancel/i.test(String(error.errMsg || ''))) reject(cancelledError());
        else reject(new Error('没有读取到微信文件。'));
      },
    });
  });
}
// #endif

// #ifdef APP-PLUS
function appDirectoryEntries(fsType) {
  return new Promise((resolve, reject) => {
    plus.io.requestFileSystem(fsType, (fileSystem) => {
      const reader = fileSystem.root.createReader();
      reader.readEntries((entries) => {
        resolve(Array.isArray(entries) ? entries : [entries].filter(Boolean));
      }, () => reject(new Error('无法读取下载目录。')));
    }, () => reject(new Error('无法访问下载目录。')));
  });
}

function appReadEntry(entry) {
  return new Promise((resolve, reject) => {
    entry.file((file) => {
      const reader = new plus.io.FileReader();
      reader.onloadend = (event) => {
        const result = (event && event.target && event.target.result) || reader.result || '';
        resolve(String(result));
      };
      reader.onerror = () => reject(new Error('读取备份文件失败。'));
      reader.readAsText(file, 'utf-8');
    }, () => reject(new Error('读取备份文件失败。')));
  });
}

function chooseAppBackupFile() {
  return appDirectoryEntries(plus.io.PUBLIC_DOWNLOADS).then((entries) => {
    const files = entries
      .filter((entry) => entry && entry.isFile && /\.json$/i.test(entry.name || ''))
      .sort((a, b) => {
        const aBackup = String(a.name || '').startsWith(BACKUP_FILE_PREFIX) ? 1 : 0;
        const bBackup = String(b.name || '').startsWith(BACKUP_FILE_PREFIX) ? 1 : 0;
        return bBackup - aBackup || String(b.name || '').localeCompare(String(a.name || ''));
      })
      .slice(0, 5);
    if (!files.length) {
      return Promise.reject(new Error('下载目录中没有找到备份 JSON；也可以使用“粘贴”。'));
    }
    return new Promise((resolve, reject) => {
      uni.showActionSheet({
        itemList: files.map((entry) => entry.name),
        success: (choice) => {
          const entry = files[choice.tapIndex];
          if (!entry) {
            reject(cancelledError());
            return;
          }
          appReadEntry(entry).then((text) => {
            if (text.length > MAX_BACKUP_FILE_BYTES) {
              reject(new Error('备份文件超过 8MB，无法读取。'));
              return;
            }
            resolve({ name: entry.name, text });
          }).catch(reject);
        },
        fail: () => reject(cancelledError()),
      });
    });
  }).catch((error) => {
    if (error && error.cancelled) throw error;
    throw new Error(error && error.message ? error.message : '无法读取下载目录中的备份。');
  });
}

function saveAppBackupFile(filename, text) {
  return new Promise((resolve, reject) => {
    plus.io.requestFileSystem(plus.io.PUBLIC_DOWNLOADS, (fileSystem) => {
      fileSystem.root.getFile(filename, { create: true, exclusive: false }, (fileEntry) => {
        fileEntry.createWriter((writer) => {
          let truncated = false;
          writer.onerror = () => reject(new Error('写入备份文件失败。'));
          writer.onwriteend = () => {
            if (!truncated) {
              truncated = true;
              writer.onwriteend = () => resolve({
                mode: 'saved',
                label: `备份已保存到下载目录：${filename}`,
              });
              writer.write(text);
            }
          };
          writer.truncate(0);
        }, () => reject(new Error('写入备份文件失败。')));
      }, () => reject(new Error('无法在下载目录创建备份文件。')));
    }, () => reject(new Error('无法访问下载目录。')));
  });
}
// #endif

export function chooseBackupFileText() {
  // #ifdef H5
  return chooseH5BackupFile();
  // #endif
  // #ifdef MP-WEIXIN
  return chooseWechatBackupFile();
  // #endif
  // #ifdef APP-PLUS
  return chooseAppBackupFile();
  // #endif
  return Promise.reject(new Error('当前平台暂不支持选择备份文件。'));
}

export function saveBackupFileText(filename, text) {
  // #ifdef H5
  return Promise.resolve(downloadTextFile(filename, text, 'application/json')
    ? { mode: 'downloaded', label: '备份文件已下载。' }
    : { mode: 'failed', label: '备份下载失败，请改用复制备份 JSON。' });
  // #endif
  // #ifdef MP-WEIXIN
  return new Promise((resolve, reject) => {
    if (typeof wx === 'undefined' || !wx.shareFileMessage) {
      reject(new Error('当前微信版本不支持分享备份文件。'));
      return;
    }
    const filePath = `${wx.env.USER_DATA_PATH}/${filename}`;
    const manager = wx.getFileSystemManager();
    try {
      manager.writeFileSync(filePath, text, 'utf8');
      wx.shareFileMessage({
        filePath,
        fileName: filename,
        success: () => resolve({ mode: 'shared', label: '备份文件已准备发送。' }),
        fail: (error) => {
          if (error && /cancel/i.test(String(error.errMsg || ''))) {
            reject(cancelledError());
          } else {
            reject(new Error('发送备份文件失败。'));
          }
        },
      });
    } catch (error) {
      reject(new Error('写入微信备份文件失败。'));
    }
  });
  // #endif
  // #ifdef APP-PLUS
  return saveAppBackupFile(filename, text);
  // #endif
  return Promise.reject(new Error('当前平台暂不支持导出备份文件。'));
}
