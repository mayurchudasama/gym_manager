import {Linking} from 'react-native';
import {useTranslation} from 'react-i18next';

import {formatDateRange, formatDisplayDate, type ISODate} from '@gym/domain/dates';
import type {PaymentMode} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {whatsAppUrl} from '@gym/domain/whatsapp';

export type ReceiptDetails = {
  name: string;
  mobile: string;
  received: number;
  mode: PaymentMode;
  date: ISODate;
  dueAfter: number;
  /** Present for a renewal. */
  renewal?: {months: number; packageName: string | null; startDate: ISODate; endDate: ISODate};
};

/**
 * Text receipt sent through WhatsApp after a renewal or a due payment.
 * A wa.me link cannot carry a file; the PDF receipt is shared from the payment row (useDocuments).
 */
export function useWhatsAppReceipt() {
  const {t} = useTranslation();

  const message = (details: ReceiptDetails): string => {
    const lines = [t('receipt.greeting', {name: details.name})];
    if (details.received > 0) {
      lines.push(
        t('receipt.received', {
          amount: formatRupees(details.received),
          mode: t(details.mode === 'upi' ? 'members.add.upi' : 'members.add.cash'),
          date: formatDisplayDate(details.date),
        }),
      );
    }
    if (details.renewal) {
      lines.push(
        t('receipt.package', {
          package: packageLabel(t, details.renewal),
          period: formatDateRange(details.renewal.startDate, details.renewal.endDate),
        }),
      );
    }
    lines.push(details.dueAfter > 0 ? t('receipt.due', {amount: formatRupees(details.dueAfter)}) : t('receipt.noDue'));
    lines.push(t('receipt.thanks'));
    return lines.join('\n');
  };

  /** Opens WhatsApp with the receipt; a missing WhatsApp app is not an error worth stopping for. */
  const send = async (details: ReceiptDetails): Promise<void> => {
    try {
      await Linking.openURL(whatsAppUrl(details.mobile, message(details)));
    } catch {
      // WhatsApp not installed or the link was refused: the payment is already saved.
    }
  };

  return {message, send};
}
