import type { Input } from '../../packages/inspector/model';
// Capture entries synchronously during the drop event. Chromium returns directory listings in batches.
export async function dropped(transfer: DataTransfer): Promise<Input> {
  const entries = Array.from(transfer.items, (x) => x.webkitGetAsEntry?.()).filter(
    (e): e is FileSystemEntry => !!e
  );
  if (!entries.length || (entries.length === 1 && entries[0].isFile)) {
    const file = transfer.files[0];
    if (transfer.files.length === 1 && file && /\.zip$/i.test(file.name)) return { mode: 'ZIP', file };
    throw Error('Drop one project folder or a ZIP. You can also use the buttons to select files.');
  }
  if (entries.length !== 1 || !entries[0].isDirectory) throw Error('Select one project at a time.');
  const files: { path: string; file: File }[] = [];
  async function visit(entry: FileSystemEntry) {
    if (entry.isFile) {
      if (files.length >= 60000)
        throw Error('This folder is too large. Try a smaller folder without dependencies.');
      const file = await new Promise<File>((done, fail) =>
        (entry as FileSystemFileEntry).file(done, fail)
      );
      files.push({ path: entry.fullPath.slice(1), file });
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const batch = await new Promise<FileSystemEntry[]>((done, fail) =>
          reader.readEntries(done, fail)
        );
        if (!batch.length) break;
        for (const child of batch) {
          if (
            child.isDirectory &&
            /^(?:node_modules|\.git|\.next|dist|build|coverage|vendor|\.venv)$/i.test(child.name)
          )
            continue;
          await visit(child);
        }
      }
    }
  }
  await visit(entries[0]);
  return { mode: 'Folder', files };
}
