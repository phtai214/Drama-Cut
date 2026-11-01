// Đọc/ghi JSON an toàn: ghi file tạm cùng thư mục rồi rename (nguyên tử trên cùng ổ đĩa),
// mất điện giữa chừng thì file cũ vẫn nguyên.
import fs from 'node:fs/promises';
import path from 'node:path';

export async function readJson(file) {
  try {
    return { data: JSON.parse(await fs.readFile(file, 'utf8')), exists: true };
  } catch (err) {
    if (err.code === 'ENOENT') return { data: null, exists: false };
    if (err instanceof SyntaxError) return { data: null, exists: true, corrupt: true };
    throw err;
  }
}

export async function writeJsonAtomic(file, data) {
  await writeFileAtomic(file, `${JSON.stringify(data, null, 2)}\n`);
}

export async function writeFileAtomic(file, content) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tmp, content, 'utf8');
    await fs.rename(tmp, file);
  } catch (err) {
    await fs.rm(tmp, { force: true });
    throw err;
  }
}

// Xếp hàng các tác vụ ghi để hai PUT gần nhau không đè mất của nhau
export function createQueue() {
  let tail = Promise.resolve();
  return (task) => {
    const run = tail.then(task, task);
    tail = run.catch(() => {});
    return run;
  };
}
