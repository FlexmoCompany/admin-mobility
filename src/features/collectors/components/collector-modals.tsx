import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  NumberInput,
  PasswordInput,
  Select,
  Stack,
  TextInput,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';

import { InfoList } from '@/shared/ui/section-card';

import { flattenTerritory, getTerritory } from '@/features/territory/api';
import type {
  AgentRole,
  Collector,
  CollectorStatus,
  CreateCollectorPayload,
  UpdateCollectorPayload,
} from '../api/collectors-api';
import { isStandAgentRole } from '../api/collectors-api';
import { money } from './format';

const statusOptions = [
  { value: 'active', label: 'Actif' },
  { value: 'suspended', label: 'Suspendu' },
  { value: 'inactive', label: 'Inactif' },
];

const roleOptions = [
  { value: 'recruiter', label: 'Recruteur' },
  { value: 'collector', label: 'Collecteur' },
  { value: 'mixte', label: 'Mixte (recruteur + stand)' },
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

/** Création / réglages agent (recruteur, collecteur ou mixte). */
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
  const [role, setRole] = useState<AgentRole>('collector');
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [standId, setStandId] = useState<string | null>(null);
  const [ceiling, setCeiling] = useState<number | ''>('');
  const [status, setStatus] = useState<CollectorStatus>('active');

  const territoryQuery = useQuery({
    queryKey: ['territory'],
    queryFn: getTerritory,
    enabled: opened,
  });
  const flat = useMemo(
    () => flattenTerritory(territoryQuery.data ?? []),
    [territoryQuery.data]
  );
  const standOptions = zoneId ? flat.standsByZone.get(zoneId) ?? [] : [];

  useEffect(() => {
    setFirstName(collector?.firstName ?? '');
    setLastName(collector?.lastName ?? '');
    setPhoneNumber(collector?.phoneNumber ?? '');
    setPassword('');
    setRole(collector?.role ?? 'collector');
    setZoneId(collector?.zoneId ?? null);
    setStandId(collector?.standId ?? null);
    setCeiling(collector?.cashCeilingXof ?? '');
    setStatus(collector?.status ?? 'active');
  }, [collector, opened]);

  useEffect(() => {
    // Ne pas vider le stand tant que le territoire charge (sinon l’édition perd le stand).
    if (!territoryQuery.isSuccess || !zoneId || !standId) return;
    const ok = (flat.standsByZone.get(zoneId) ?? []).some((s) => s.value === standId);
    if (!ok) setStandId(null);
  }, [zoneId, standId, flat.standsByZone, territoryQuery.isSuccess]);

  const needsStand = isStandAgentRole(role);
  const ceilingValue = ceiling === '' ? null : Number(ceiling);

  const submit = () => {
    if (!zoneId) return;
    if (collector) {
      onUpdate(collector.id, {
        role,
        zoneId,
        standId: needsStand ? standId : null,
        cashCeilingXof: needsStand ? ceilingValue : null,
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
      role,
      zoneId,
      ...(needsStand ? { standId: standId ?? undefined, cashCeilingXof: ceilingValue } : {}),
    });
  };

  const invalid = editing
    ? (Boolean(password) && password.length < 6) ||
      !zoneId ||
      (needsStand && !standId)
    : !firstName.trim() ||
      !lastName.trim() ||
      !phoneNumber.trim() ||
      password.length < 6 ||
      !zoneId ||
      (needsStand && !standId);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      title={editing ? `Réglages · ${collector?.firstName} ${collector?.lastName}` : 'Nouvel agent'}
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
        <Select
          label="Rôle"
          data={roleOptions}
          value={role}
          onChange={(v) => setRole((v as AgentRole) || 'collector')}
          allowDeselect={false}
        />
        <Select
          label="Zone"
          description="Ville · commune · zone. Obligatoire pour tous les agents."
          placeholder={territoryQuery.isLoading ? 'Chargement…' : 'Choisir une zone'}
          data={flat.zones}
          value={zoneId}
          onChange={setZoneId}
          searchable
          required
          nothingFoundMessage="Créez d’abord le territoire"
        />
        {needsStand ? (
          <>
            <Select
              label="Stand"
              description="Uniquement les stands actifs de la zone."
              placeholder={zoneId ? 'Choisir un stand' : 'Choisissez d’abord une zone'}
              data={standOptions}
              value={standId}
              onChange={setStandId}
              searchable
              required
              disabled={!zoneId}
              nothingFoundMessage="Aucun stand actif dans cette zone"
            />
            <NumberInput
              label="Plafond de caisse (F CFA)"
              description={`Vide : plafond par défaut (${money(defaultCeiling)}). Au-delà, plus d’encaissement avant remise.`}
              value={ceiling}
              onChange={(v) => setCeiling(typeof v === 'number' ? v : '')}
              min={1000}
              step={10000}
              thousandSeparator=" "
              allowDecimal={false}
              allowNegative={false}
            />
          </>
        ) : null}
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
          description="6 caractères minimum. À transmettre à l’agent."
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
            {editing ? 'Enregistrer' : 'Créer l’agent'}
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
          <div className="fm-well">
            <InfoList
              rows={[
                { label: 'Collecteur', value: `${collector.firstName} ${collector.lastName}` },
                { label: 'Stand', value: collector.station ?? 'Stand' },
                { label: 'En caisse', value: money(cash) },
              ]}
            />
          </div>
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
