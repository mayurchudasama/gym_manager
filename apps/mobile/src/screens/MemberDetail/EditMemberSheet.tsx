import {Controller} from 'react-hook-form';
import {Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {SegmentedControl} from '../../components/SegmentedControl';
import {TextField} from '../../components/TextField';
import type {Gender} from '@gym/domain/fees';
import type {Member} from '@gym/domain/members';
import {useEditMemberForm} from '../../hooks/useEditMemberForm';
import {styles} from './sheet.styles';

type Props = {member: Member; onClose: () => void; onSaved: () => void};

export function EditMemberSheet({member, onClose, onSaved}: Props) {
  const {t} = useTranslation();
  const form = useEditMemberForm(member, onSaved);
  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('members.edit.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t('members.edit.title')}
      </Text>
      <Controller
        control={form.control}
        name="name"
        render={({field}) => (
          <TextField
            label={t('members.add.name')}
            autoCapitalize="words"
            maxLength={60}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.name?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="mobile"
        render={({field}) => (
          <TextField
            label={t('members.add.mobile')}
            keyboardType="phone-pad"
            maxLength={16}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.mobile?.message}
            errorText={form.duplicateName ? t('members.add.duplicate', {name: form.duplicateName}) : undefined}
          />
        )}
      />
      <Controller
        control={form.control}
        name="address"
        render={({field}) => (
          <TextField
            label={t('members.add.address')}
            maxLength={200}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.address?.message}
          />
        )}
      />
      <View style={styles.group}>
        <Text style={styles.groupLabel}>{t('members.add.gender')}</Text>
        <SegmentedControl<Gender>
          options={[
            {value: 'M', label: t('gender.male')},
            {value: 'F', label: t('gender.female')},
          ]}
          value={form.gender}
          onChange={form.setGender}
          accessibilityLabel={t('members.add.gender')}
        />
        <Text style={styles.lead}>{t('members.edit.genderHelp')}</Text>
      </View>
      {form.saveError ? (
        <Text style={styles.saveError} accessibilityRole="alert">
          {t(form.saveError)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
          <Text style={styles.cancelLabel}>{t('actions.cancel')}</Text>
        </Pressable>
        <Pressable
          style={[styles.save, form.isSubmitting && styles.saveDisabled]}
          onPress={form.submit}
          disabled={form.isSubmitting}
          accessibilityRole="button">
          <Text style={styles.saveLabel}>{t('members.edit.save')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
