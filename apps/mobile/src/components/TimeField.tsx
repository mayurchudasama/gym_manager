import DateTimePicker, {DateTimePickerAndroid, type DateTimePickerEvent} from '@react-native-community/datetimepicker';
import {useState} from 'react';
import {Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, palette} from '../design-system/theme/tokens';
import {atTime, formatTimeOfDay, toTimeOfDay, type TimeOfDay} from '@gym/domain/reminders';
import {today} from '@gym/domain/dates';
import {Icon} from './Icon';
import {fieldStyles} from './TextField';

type Props = {label: string; value: TimeOfDay; onChange: (value: TimeOfDay) => void};

/** Time input, the same pattern as DateField: system dialog on Android, wheel under the field on iOS. */
export function TimeField({label, value, onChange}: Props) {
  const {t} = useTranslation();
  const [open, setOpen] = useState(false);
  const current = atTime(today(), value);

  const handleChange = (event: DateTimePickerEvent, date?: Date) => {
    if (event.type === 'set' && date) onChange(toTimeOfDay(date));
  };

  const handlePress = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({value: current, mode: 'time', onChange: handleChange});
      return;
    }
    setOpen(previous => !previous);
  };

  return (
    <View style={styles.container}>
      <Text style={fieldStyles.label}>{label}</Text>
      <Pressable
        onPress={handlePress}
        style={styles.box}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${formatTimeOfDay(value)}`}
        accessibilityHint={t('common.changeTime')}
        accessibilityState={{expanded: Platform.OS === 'ios' ? open : undefined}}>
        <Text style={styles.value}>{formatTimeOfDay(value)}</Text>
        <Icon name="clock" size={18} color={palette.muted} />
      </Pressable>
      {open && Platform.OS === 'ios' ? (
        <View style={styles.wheel}>
          <DateTimePicker value={current} mode="time" display="spinner" onChange={handleChange} themeVariant="light" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {gap: 6},
  box: {...fieldStyles.box, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  value: {fontFamily: fonts.body, fontSize: 15, color: palette.ink},
  wheel: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    overflow: 'hidden',
    alignItems: 'center',
  },
});
