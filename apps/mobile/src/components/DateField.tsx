import DateTimePicker, {DateTimePickerAndroid, type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {useState} from 'react';
import {Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, palette} from '../design-system/theme/tokens';
import {formatDisplayDate, parseISODate, toISODate, type ISODate} from '@gym/domain/dates';
import {Icon} from './Icon';
import {fieldStyles} from './TextField';

type Props = {
  label: string;
  value: ISODate;
  onChange: (value: ISODate) => void;
  minimumDate?: ISODate;
  maximumDate?: ISODate;
  /** Translation key of the validation message, if any. */
  errorKey?: string;
};

/**
 * Date input styled like the mockups' text fields. Android opens the system date
 * dialog; iOS expands an inline calendar under the field (no nested modal, so it
 * also works inside a bottom sheet).
 */
export function DateField({label, value, onChange, minimumDate, maximumDate, errorKey}: Props) {
  const {t} = useTranslation();
  const [open, setOpen] = useState(false);
  const min = minimumDate ? parseISODate(minimumDate) : undefined;
  const max = maximumDate ? parseISODate(maximumDate) : undefined;

  const handlePress = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: parseISODate(value),
        mode: 'date',
        minimumDate: min,
        maximumDate: max,
        onChange: (event: DateTimePickerEvent, date?: Date) => {
          if (event.type === 'set' && date) onChange(toISODate(date));
        },
      });
      return;
    }
    setOpen(current => !current);
  };

  const handleIosChange = (_event: DateTimePickerEvent, date?: Date) => {
    if (date) onChange(toISODate(date));
    setOpen(false);
  };

  const error = errorKey ? t(errorKey) : undefined;
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={handlePress}
        style={[styles.box, error ? styles.boxError : null]}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatDisplayDate(value)}`}
        accessibilityHint={t('common.changeDate')}
        accessibilityState={{expanded: Platform.OS === 'ios' ? open : undefined}}>
        <Text style={styles.value}>{formatDisplayDate(value)}</Text>
        <Icon name="calendar" size={18} color={palette.muted} />
      </Pressable>
      {open && Platform.OS === 'ios' ? (
        <View style={styles.calendar}>
          <DateTimePicker
            value={parseISODate(value)}
            mode="date"
            display="inline"
            minimumDate={min}
            maximumDate={max}
            onChange={handleIosChange}
            accentColor={palette.ink}
            themeVariant="light"
          />
        </View>
      ) : null}
      {error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {gap: 6},
  label: fieldStyles.label,
  box: {...fieldStyles.box, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  boxError: {borderColor: palette.danger},
  value: {fontFamily: fonts.body, fontSize: 15, color: palette.ink},
  calendar: {borderRadius: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card, overflow: 'hidden'},
  error: fieldStyles.error,
});
