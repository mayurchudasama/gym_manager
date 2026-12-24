import ReactNativeBlobUtil from 'react-native-blob-util';
import {generatePDF} from 'react-native-html-to-pdf';
import Share from 'react-native-share';

const {fs} = ReactNativeBlobUtil;
/** In the cache, so the phone may clear it; emptied before each export because files hold members' details. */
const exportDir = () => `${fs.dirs.CacheDir}/exports`;

async function freshPath(fileName: string): Promise<string> {
  const dir = exportDir();
  if (await fs.exists(dir)) await fs.unlink(dir);
  await fs.mkdir(dir);
  return `${dir}/${fileName}`;
}

/** Opens the share sheet. Resolves false when the owner closes it without sharing. */
async function share(path: string, mime: string): Promise<boolean> {
  const result = await Share.open({url: `file://${path}`, type: mime, failOnCancel: false});
  return result.success && !result.dismissedAction;
}

export async function shareText(fileName: string, content: string, mime: string): Promise<boolean> {
  const path = await freshPath(fileName);
  await fs.writeFile(path, content, 'utf8');
  return share(path, mime);
}

/** A4 PDF from HTML. `fileName` without extension. */
export async function sharePdf(fileName: string, html: string): Promise<boolean> {
  const path = await freshPath(`${fileName}.pdf`);
  const {filePath} = await generatePDF({html, fileName, width: 595, height: 842});
  await fs.mv(filePath, path);
  return share(path, 'application/pdf');
}

/** System file picker; null when cancelled. */
export async function pickTextFile(): Promise<string | null> {
  const picked = await ReactNativeBlobUtil.open.pick({mime: '*/*'});
  return picked ? fs.readFile(picked, 'utf8') : null;
}
