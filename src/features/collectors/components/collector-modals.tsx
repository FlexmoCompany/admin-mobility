import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  PasswordInput,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';

import type {
  Collector,
  CollectorStatus,
  CreateCollectorPayload,
  UpdateCollectorPayload,
} from '../api/collectors-api';
import { money } from './format';

const statusOptions = [
  { value: 'active', label: 'Actif' },
  { value: 'suspended', label: 'Suspendu' },
  { value: 'inactive', label: 'Inactif' },
];

interface CollectorFormModalProps {
  opened: boolean;
  collector: Collector | null;
  defaultCeiling: number;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (payload: CreateCollectorPayload) => void;
  onUpdate: (id: string, payload: UpdateCollectorPayload) => void;
}

/** Création (identité + mot de passe provisoire) ou réglages d'un collecteur. */
export function CollectorFormModal({
  opened,
  collector,
  defaultCeiling,
  isSubmitting,
  onClose,
  onCreate,
  onUpdate,
}: CollectorFormModalProps) {
  const editing = Boolean(collector);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [station, setStation] = useState('');
  const [ceiling, setCeiling] = useState<number | ''>('');
  const [status, setStatus] = useState<CollectorStatus>('active');

  useEffect(() => {
    setFirstName(collector?.firstName ?? '');
    setLastName(collector?.lastName ?? '');
    setPhoneNumber(collector?.phoneNumber ?? '');
    setPassword('');
    setStation(collector?.station ?? '');
    setCeiling(collector?.cashCeilingXof ?? '');
    setStatus(collector?.status ?? 'active');
  }, [collector, opened]);

  const ceilingValue = ceiling === '' ? null : Number(ceiling);

  const submit = () => {
    if (collector) {
      onUpdate(collector.id, {
        station: station.trim(),
        cashCeilingXof: ceilingValue,
        status,
        ...(password ? { password } : {}),
      });
      return;
    }
    onCreate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phoneNumber: phoneNumber.trim(),
      password,
      station: station.trim(),
      cashCeilingXof: ceilingValue,
    });
  };

  const invalid = editing
    ? Boolean(password) && password.length < 6
    : !firstName.trim() || !lastName.trim() || !phoneNumber.trim() || password.length < 6 || !station.trim();

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      title={editing ? `Réglages · ${collector?.firstName} ${collector?.lastName}` : 'Nouveau collecteur'}
    >
      <Stack>
        {editing ? null : (
          <>
            <Group grow>
              <TextInput label="Prénom" value={firstName} onChange={(e) => setFirstName(e.currentTarget.value)} required />
              <TextInput label="Nom" value={lastName} onChange={(e) => setLastName(e.currentTarget.value)} required />
            </Group>
            <TextInput
              label="Téléphone"
              description="Sert d’identifiant dans l’app FlexMo Agent."
              placeholder="+2250700000000"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.currentTarget.value)}
              required
            />
          </>
        )}
        <TextInput
          label="Stand"
          placeholder="Gare d’Adjamé"
          value={station}
          onChange={(e) => setStation(e.currentTarget.value)}
          required={!editing}
        />
        <NumberInput
          label="Plafond de caisse (F CFA)"
          description={`Vide : plafond par défaut (${money(defaultCeiling)}). Au-delà, le collecteur ne peut plus encaisser avant la remise à la patrouille.`}
          value={ceiling}
          onChange={(v) => setCeiling(typeof v === 'number' ? v : '')}
          min={1000}
          step={10000}
          thousandSeparator=" "
          allowDecimal={false}
          allowNegative={false}
        />
        {editing ? (
          <Select
            label="Statut"
            data={statusOptions}
            value={status}
            onChange={(v) => setStatus((v as CollectorStatus) || 'active')}
            allowDeselect={false}
          />
        ) : null}
        <PasswordInput
          label={editing ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe provisoire'}
          description="6 caractères minimum. À transmettre au collecteur."
          value={password}
          onChange={(e) => setPassword(e.currentTarget.value)}
          required={!editing}
          error={password && password.length < 6 ? '6 caractères minimum' : null}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            Annuler
          </Button>
          <Button onClick={submit} loading={isSubmitting} disabled={invalid}>
            {editing ? 'Enregistrer' : 'Créer le collecteur'}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

interface HandoverModalProps {
  collector: (Collector & { cashOnHand: number }) | null;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (id: string, amount: number, note?: string) => void;
}

/** La patrouille passe au stand : on enregistre les espèces qu'elle emporte. */
export function HandoverModal({ collector, isSubmitting, onClose, onSubmit }: HandoverModalProps) {
  const [amount, setAmount] = useState<number | ''>('');
  const [note, setNote] = useState('');

  useEffect(() => {
    setAmount(collector?.cashOnHand || '');
    setNote('');
  }, [collector]);

  const cash = collector?.cashOnHand ?? 0;
  const value = amount === '' ? 0 : Number(amount);
  const tooMuch = value > cash;

  return (
    <Modal opened={Boolean(collector)} onClose={onClose} centered title="Remise à la patrouille">
      {collector ? (
        <Stack>
          <Text size="sm">
            {collector.firstName} {collector.lastName} · {collector.station ?? 'Stand'} — en caisse :{' '}
            <b>{money(cash)}</b>
          </Text>
          <NumberInput
            label="Montant récupéré (F CFA)"
            value={amount}
            onChange={(v) => setAmount(typeof v === 'number' ? v : '')}
            min={1}
            max={cash}
            thousandSeparator=" "
            allowDecimal={false}
            allowNegative={false}
            error={tooMuch ? `La caisse ne contient que ${money(cash)}` : null}
          />
          <TextInput
            label="Note (facultatif)"
            placeholder="Nom du patrouilleur, n° de bordereau…"
            value={note}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
          <Alert variant="light" color="blue">
            La caisse du collecteur baisse de ce montant. Les espèces passent « en transit » jusqu’au dépôt
            sur le compte Total.
          </Alert>
          <Group justify="flex-end">
            <Button variant="default" onClick={onClose}>
              Annuler
            </Button>
            <Button
              onClick={() => onSubmit(collector.id, value, note.trim() || undefined)}
              loading={isSubmitting}
              disabled={value < 1 || tooMuch}
            >
              Enregistrer la remise
            </Button>
          </Group>
        </Stack>
      ) : null}
    </Modal>
  );
}
