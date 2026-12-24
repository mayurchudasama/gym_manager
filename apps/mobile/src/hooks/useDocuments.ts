import {useState} from 'react';
import {Alert} from 'react-native';
import {useTranslation} from 'react-i18next';

import {monthKey, today} from '@gym/domain/dates';
import {receiptHtml, receiptNumber, reportCsv, reportHtml, type ReceiptData, type ReportData, type Translate} from '@gym/domain/documents';
import {sharePdf, shareText} from '../services/files/shareFile';
import {useSessionStore} from '../store/session.store';

/** Receipt PDFs and the monthly report, sent through the phone's share sheet. */
export function useDocuments() {
  const {t} = useTranslation();
  const [busy, setBusy] = useState(false);
  const translate: Translate = (key, values) => t(key, values ?? {});
  const gymName = useSessionStore(state => state.account?.gymName ?? null);

  const run = async (work: (gymName: string | null) => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try {
      await work(gymName);
    } catch {
      Alert.alert(t('documents.failed'));
    } finally {
      setBusy(false);
    }
  };

  const shareReceipt = (data: Omit<ReceiptData, 'gymName' | 'today'>) =>
    run(gymName => sharePdf(`receipt-${receiptNumber(data.payment)}`, receiptHtml({...data, gymName, today: today()}, translate)));

  const exportReport = (data: Omit<ReportData, 'gymName'>) => {
    const name = `gym-report-${monthKey(data.month)}`;
    Alert.alert(t('documents.chooseFormat'), undefined, [
      {text: t('actions.cancel'), style: 'cancel'},
      {
        text: t('documents.csv'),
        onPress: () => void run(gymName => shareText(`${name}.csv`, reportCsv({...data, gymName}, translate), 'text/csv')),
      },
      {text: t('documents.pdf'), onPress: () => void run(gymName => sharePdf(name, reportHtml({...data, gymName}, translate)))},
    ]);
  };

  return {busy, shareReceipt, exportReport};
}
