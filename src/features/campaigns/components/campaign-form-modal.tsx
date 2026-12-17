import { useEffect, useState } from 'react';
import {
  Accordion,
  Anchor,
  Button,
  Checkbox,
  Collapse,
  Group,
  Image,
  Modal,
  NumberInput,
  Select,
  SimpleGrid,
  Stack,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';

import { parseFrDate, toIsoDay } from '@/shared/lib/date-input';

import type {
  Campaign,
  CampaignFormValues,
  CampaignKind,
  CampaignMechanic,
  PayoutMode,
  PrizeKind,
  ScoreMetric,
} from '../types';
import { campaignToFormValues, uploadCampaignCover, uploadPrizeImage } from '../api';
import { campaignCoverSrc } from '../cover';
import { ImageDropzone } from './image-dropzone';
import { ensureThreePrizes, PrizePodiumEditor } from './prize-podium-editor';

type PrizeFiles = [File | null, File | null, File | null];
type PrizePreviews = [string | null, string | null, string | null];

const emptyPrizeFiles = (): PrizeFiles => [null, null, null];
const emptyPrizePreviews = (): PrizePreviews => [null, null, null];

function revokePreview(url: string | null) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

const emptyForm = (): CampaignFormValues => ({
  title: 'Challenge Carburant du mois',
  kind: 'CONTEST',
  mechanic: 'ranking',
  scoreMetric: 'fuel_liters',
  incentivePayoutMode: 'once_threshold',
  incentiveMetric: 'recharge_amount',
  incentiveThreshold: '10000',
  incentiveRewardLabel: 'Bonus 500 F',
  incentiveRewardKind: 'cash',
  incentiveRewardAmount: '500',
  summary: 'Fais le plein, grimpe au classement, gagne des lots.',
  rules:
    'Chaque litre acheté via Mobility Pay compte pour le classement. Les 3 premiers à la clôture remportent les lots du podium. Compte actif requis.',
  coverage: 'Tous les chauffeurs',
  coverImageUrl: '',
  startsAt: new Date().toISOString().slice(0, 10),
  endsAt: new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10),
  maxEntries: '500',
  accountActive: true,
  minTenureDaysEnabled: false,
  minTenureDays: '7',
  minWaveRechargesEnabled: true,
  minWaveRecharges: '2',
  minFuelPurchasesEnabled: false,
  minFuelPurchases: '1',
  minReferralsEnabled: false,
  minReferrals: '3',
  prizes: ensureThreePrizes([
    {
      label: 'Casque + 100 000 F',
      kind: 'physical',
      role: 'sponsor',
      amount: '100000',
      imageUrl: '',
    },
    {
      label: 'Bonus carburant 50 000 F',
      kind: 'voucher',
      role: 'sponsor',
      amount: '50000',
      imageUrl: '',
    },
    {
      label: '25 000 FCFA',
      kind: 'cash',
      role: 'sponsor',
      amount: '25000',
      imageUrl: '',
    },
  ]),
});

interface CampaignFormModalProps {
  opened: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (values: CampaignFormValues) => Promise<void>;
  mode?: 'create' | 'edit';
  initial?: Campaign | null;
}

export function CampaignFormModal({
  opened,
  isSubmitting,
  onClose,
  onSubmit,
  mode = 'create',
  initial = null,
}: CampaignFormModalProps) {
  const isEdit = mode === 'edit';
  const [form, setForm] = useState<CampaignFormValues>(emptyForm);
  const [showCoverUrl, setShowCoverUrl] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [prizeFiles, setPrizeFiles] = useState<PrizeFiles>(emptyPrizeFiles);
  const [prizePreviews, setPrizePreviews] =
    useState<PrizePreviews>(emptyPrizePreviews);

  const resetLocalImages = () => {
    revokePreview(coverPreview);
    prizePreviews.forEach(revokePreview);
    setCoverFile(null);
    setCoverPreview(null);
    setPrizeFiles(emptyPrizeFiles());
    setPrizePreviews(emptyPrizePreviews());
  };

  useEffect(() => {
    if (opened) {
      resetLocalImages();
      setForm(
        isEdit && initial ? campaignToFormValues(initial) : emptyForm()
      );
      setShowCoverUrl(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open
  }, [opened, isEdit, initial?.id]);

  const set = <K extends keyof CampaignFormValues>(key: K, value: CampaignFormValues[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setMechanic = (mechanic: CampaignMechanic) => {
    setForm((prev) => ({
      ...prev,
      mechanic,
      prizes:
        mechanic === 'incentive' ? prev.prizes : ensureThreePrizes(prev.prizes),
    }));
  };

  const pickCover = (file: File | null) => {
    revokePreview(coverPreview);
    if (!file) {
      setCoverFile(null);
      setCoverPreview(null);
      set('coverImageUrl', '');
      return;
    }
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
    set('coverImageUrl', '');
  };

  const pickPrizeImage = (index: 0 | 1 | 2, file: File | null) => {
    revokePreview(prizePreviews[index]);
    setPrizeFiles((prev) => {
      const next = [...prev] as PrizeFiles;
      next[index] = file;
      return next;
    });
    setPrizePreviews((prev) => {
      const next = [...prev] as PrizePreviews;
      next[index] = file ? URL.createObjectURL(file) : null;
      return next;
    });
    setForm((prev) => ({
      ...prev,
      prizes: prev.prizes.map((p, i) =>
        i === index ? { ...p, imageUrl: '' } : p
      ),
    }));
  };

  const handleConfirm = async () => {
    setUploading(true);
    try {
      let coverImageUrl = form.coverImageUrl.trim();
      if (coverFile) {
        coverImageUrl = await uploadCampaignCover(coverFile);
      }

      const prizes = await Promise.all(
        form.prizes.map(async (prize, i) => {
          const file = prizeFiles[i as 0 | 1 | 2];
          if (file) {
            return { ...prize, imageUrl: await uploadPrizeImage(file) };
          }
          const url = prize.imageUrl.trim();
          return {
            ...prize,
            imageUrl: url.startsWith('blob:') ? '' : url,
          };
        })
      );

      await onSubmit({ ...form, coverImageUrl, prizes });
    } finally {
      setUploading(false);
    }
  };

  const canSubmit =
    form.title.trim().length > 2 &&
    form.rules.trim().length > 0 &&
    (form.mechanic === 'incentive'
      ? form.incentiveRewardLabel.trim().length > 0 &&
        (form.incentivePayoutMode === 'per_event' ||
          Number(form.incentiveThreshold) > 0)
      : form.prizes.length === 3 &&
        form.prizes.every((p) => p.label.trim().length > 0));

  const coverSrc = campaignCoverSrc({
    coverImageUrl: coverPreview || form.coverImageUrl || null,
  });

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={isEdit ? 'Modifier le défi' : 'Nouveau défi'}
      centered
      size="90%"
      styles={{
        content: {
          maxWidth: 1100,
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
        },
        body: {
          paddingTop: 8,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        },
      }}
    >
      <Text size="sm" c="dimmed" mb="sm" style={{ flexShrink: 0 }}>
        {isEdit
          ? 'Lots, libellés, règlement, critères et couverture — la mécanique reste figée.'
          : 'Crée un défi pour les chauffeurs. Choisis comment on gagne, puis les lots ou le bonus.'}
      </Text>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
        <Accordion
          multiple
          defaultValue={['base', 'rules', 'cover']}
          variant="separated"
          radius="md"
        >
          <Accordion.Item value="base">
            <Accordion.Control>Le défi</Accordion.Control>
            <Accordion.Panel>
              <Stack gap="sm">
                <TextInput
                  label="Titre"
                  value={form.title}
                  onChange={(e) => set('title', e.currentTarget.value)}
                />
                <Select
                  label="Catégorie"
                  data={[
                    { value: 'CONTEST', label: 'Défi' },
                    { value: 'REFERRAL', label: 'Parrainage' },
                  ]}
                  value={form.kind}
                  disabled={isEdit}
                  onChange={(v) => set('kind', (v as CampaignKind) || 'CONTEST')}
                />
                <TextInput
                  label="Résumé"
                  value={form.summary}
                  onChange={(e) => set('summary', e.currentTarget.value)}
                />
                <Textarea
                  label="Règlement"
                  minRows={3}
                  value={form.rules}
                  onChange={(e) => set('rules', e.currentTarget.value)}
                />
                <TextInput
                  label="Public concerné"
                  value={form.coverage}
                  onChange={(e) => set('coverage', e.currentTarget.value)}
                />
                <Group grow>
                  <DateInput
                    valueFormat="DD/MM/YYYY"
                    dateParser={parseFrDate}
                    label="Début"
                    value={form.startsAt || null}
                    maxDate={form.endsAt || undefined}
                    onChange={(value) => set('startsAt', toIsoDay(value))}
                  />
                  <DateInput
                    valueFormat="DD/MM/YYYY"
                    dateParser={parseFrDate}
                    label="Fin"
                    value={form.endsAt || null}
                    minDate={form.startsAt || undefined}
                    onChange={(value) => set('endsAt', toIsoDay(value))}
                  />
                  <NumberInput
                    label="Plafond inscriptions"
                    value={Number(form.maxEntries) || undefined}
                    onChange={(v) => set('maxEntries', String(v ?? ''))}
                  />
                </Group>
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="rules">
            <Accordion.Control>Comment on gagne</Accordion.Control>
            <Accordion.Panel>
              <Stack gap="sm">
                <Select
                  label="Comment on gagne"
                  data={[
                    {
                      value: 'lottery',
                      label: 'Tirage au sort — les chauffeurs s’inscrivent',
                    },
                    {
                      value: 'ranking',
                      label: 'Course au classement — pleins ou recharges',
                    },
                    {
                      value: 'incentive',
                      label: 'Bonus challenge — objectif ou à chaque fois',
                    },
                  ]}
                  value={form.mechanic}
                  disabled={isEdit}
                  onChange={(v) =>
                    setMechanic((v as CampaignMechanic) || 'lottery')
                  }
                />
                {form.mechanic === 'ranking' ? (
                  <Select
                    label="Sur quoi on compte"
                    data={[
                      { value: 'fuel_liters', label: 'Litres consommés' },
                      { value: 'recharge_amount', label: 'Montant rechargé' },
                    ]}
                    value={form.scoreMetric}
                    disabled={isEdit}
                    onChange={(v) =>
                      set('scoreMetric', (v as ScoreMetric) || 'fuel_liters')
                    }
                  />
                ) : null}
                {form.mechanic === 'incentive' ? (
                  <Stack gap="xs">
                    <Select
                      label="Quand on récompense"
                      data={[
                        {
                          value: 'once_threshold',
                          label: 'Récompense unique (ex. 10k rechargés → 500 F)',
                        },
                        {
                          value: 'per_event',
                          label: 'À chaque recharge / plein',
                        },
                      ]}
                      value={form.incentivePayoutMode}
                      disabled={isEdit}
                      onChange={(v) =>
                        set(
                          'incentivePayoutMode',
                          (v as PayoutMode) || 'once_threshold'
                        )
                      }
                    />
                    <Select
                      label="Sur quoi on compte"
                      data={[
                        { value: 'fuel_liters', label: 'Litres consommés' },
                        { value: 'recharge_amount', label: 'Montant rechargé' },
                      ]}
                      value={form.incentiveMetric}
                      disabled={isEdit}
                      onChange={(v) =>
                        set(
                          'incentiveMetric',
                          (v as ScoreMetric) || 'recharge_amount'
                        )
                      }
                    />
                    {form.incentivePayoutMode === 'once_threshold' ? (
                      <TextInput
                        label="Objectif à atteindre (litres ou F CFA)"
                        value={form.incentiveThreshold}
                        disabled={isEdit}
                        onChange={(e) =>
                          set('incentiveThreshold', e.currentTarget.value)
                        }
                      />
                    ) : null}
                    <TextInput
                      label="Libellé récompense"
                      value={form.incentiveRewardLabel}
                      disabled={isEdit}
                      onChange={(e) =>
                        set('incentiveRewardLabel', e.currentTarget.value)
                      }
                    />
                    <Group grow>
                      <Select
                        label="Type récompense"
                        data={[
                          { value: 'cash', label: 'Espèces' },
                          { value: 'voucher', label: 'Bonus carburant' },
                          { value: 'physical', label: 'Cadeau physique' },
                        ]}
                        value={form.incentiveRewardKind}
                        disabled={isEdit}
                        onChange={(v) =>
                          set('incentiveRewardKind', (v as PrizeKind) || 'cash')
                        }
                      />
                      <TextInput
                        label="Montant (F CFA)"
                        value={form.incentiveRewardAmount}
                        disabled={isEdit}
                        onChange={(e) =>
                          set('incentiveRewardAmount', e.currentTarget.value)
                        }
                      />
                    </Group>
                  </Stack>
                ) : null}
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="cover">
            <Accordion.Control>Image de couverture</Accordion.Control>
            <Accordion.Panel>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                <Stack gap={8} align="center">
                  <Text size="xs" c="dimmed" w="100%">
                    Aperçu mobile
                  </Text>
                  <div
                    style={{
                      width: 220,
                      borderRadius: 28,
                      border: '3px solid #0F172A',
                      background: '#F5F7FA',
                      overflow: 'hidden',
                      boxShadow: '0 8px 24px rgba(15,23,42,0.18)',
                    }}
                  >
                    <div
                      style={{
                        height: 18,
                        background: '#0F172A',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div
                        style={{
                          width: 48,
                          height: 4,
                          borderRadius: 2,
                          background: '#334155',
                        }}
                      />
                    </div>
                    <div style={{ padding: 10 }}>
                      <div
                        style={{
                          background: '#fff',
                          borderRadius: 14,
                          overflow: 'hidden',
                          border: '1px solid #E2E8F0',
                        }}
                      >
                        <Image
                          src={coverSrc}
                          alt="Aperçu de la couverture"
                          h={96}
                          fit="cover"
                        />
                        <div style={{ padding: 10 }}>
                          <Text size="xs" fw={700} lineClamp={1} c="#0F172A">
                            {form.title.trim() || 'Titre du défi'}
                          </Text>
                          <Text size="xs" c="dimmed" lineClamp={2} mt={2}>
                            {form.summary.trim() ||
                              'Le résumé apparaîtra ici dans l’app.'}
                          </Text>
                          <Text size="xs" c="dimmed" mt={6}>
                            0 inscrits
                          </Text>
                        </div>
                      </div>
                    </div>
                  </div>
                </Stack>

                <Stack gap="sm" justify="center">
                  <Text size="sm" c="dimmed">
                    Optionnel — sans fichier, l’image générique Mobility Pay
                    s’affiche.
                  </Text>
                  <ImageDropzone
                    label="Image de couverture"
                    value={coverPreview || form.coverImageUrl || null}
                    onSelect={pickCover}
                    onClear={() => pickCover(null)}
                    hint={
                      coverFile || form.coverImageUrl
                        ? 'Image personnalisée sélectionnée'
                        : 'Image générique active'
                    }
                  />
                  <Anchor
                    size="xs"
                    component="button"
                    type="button"
                    onClick={() => setShowCoverUrl((v) => !v)}
                  >
                    {showCoverUrl ? 'Masquer le lien' : 'Avancé — coller une URL'}
                  </Anchor>
                  <Collapse in={showCoverUrl}>
                    <TextInput
                      label="URL image"
                      placeholder="https://…"
                      value={coverFile ? '' : form.coverImageUrl}
                      onChange={(e) => {
                        pickCover(null);
                        set('coverImageUrl', e.currentTarget.value);
                      }}
                    />
                  </Collapse>
                </Stack>
              </SimpleGrid>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="criteria">
            <Accordion.Control>Critères d’éligibilité</Accordion.Control>
            <Accordion.Panel>
              <Stack gap="sm">
                <Checkbox
                  label="Compte actif"
                  checked={form.accountActive}
                  onChange={(e) => set('accountActive', e.currentTarget.checked)}
                />
                <Group align="flex-end">
                  <Checkbox
                    label="Ancienneté (jours)"
                    checked={form.minTenureDaysEnabled}
                    onChange={(e) =>
                      set('minTenureDaysEnabled', e.currentTarget.checked)
                    }
                  />
                  <TextInput
                    style={{ width: 100 }}
                    value={form.minTenureDays}
                    disabled={!form.minTenureDaysEnabled}
                    onChange={(e) => set('minTenureDays', e.currentTarget.value)}
                  />
                </Group>
                <Group align="flex-end">
                  <Checkbox
                    label="Min recharges Wave"
                    checked={form.minWaveRechargesEnabled}
                    onChange={(e) =>
                      set('minWaveRechargesEnabled', e.currentTarget.checked)
                    }
                  />
                  <TextInput
                    style={{ width: 100 }}
                    value={form.minWaveRecharges}
                    disabled={!form.minWaveRechargesEnabled}
                    onChange={(e) =>
                      set('minWaveRecharges', e.currentTarget.value)
                    }
                  />
                </Group>
                <Group align="flex-end">
                  <Checkbox
                    label="Min achats carburant"
                    checked={form.minFuelPurchasesEnabled}
                    onChange={(e) =>
                      set('minFuelPurchasesEnabled', e.currentTarget.checked)
                    }
                  />
                  <TextInput
                    style={{ width: 100 }}
                    value={form.minFuelPurchases}
                    disabled={!form.minFuelPurchasesEnabled}
                    onChange={(e) =>
                      set('minFuelPurchases', e.currentTarget.value)
                    }
                  />
                </Group>
                <Group align="flex-end">
                  <Checkbox
                    label="Min filleuls"
                    checked={form.minReferralsEnabled}
                    onChange={(e) =>
                      set('minReferralsEnabled', e.currentTarget.checked)
                    }
                  />
                  <TextInput
                    style={{ width: 100 }}
                    value={form.minReferrals}
                    disabled={!form.minReferralsEnabled}
                    onChange={(e) => set('minReferrals', e.currentTarget.value)}
                  />
                </Group>
              </Stack>
            </Accordion.Panel>
          </Accordion.Item>

          <Accordion.Item value="prizes">
            <Accordion.Control>
              {form.mechanic === 'incentive'
                ? 'Récompense bonus'
                : 'Lots du podium'}
            </Accordion.Control>
            <Accordion.Panel>
              {form.mechanic === 'incentive' ? (
                <Text size="sm" c="dimmed">
                  La récompense est déjà définie dans « Comment on gagne ».
                </Text>
              ) : (
                <PrizePodiumEditor
                  prizes={form.prizes}
                  previews={prizePreviews}
                  onChange={(prizes) => set('prizes', prizes)}
                  onImageSelect={pickPrizeImage}
                />
              )}
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      </div>

      <Group
        justify="flex-end"
        mt="md"
        pt="sm"
        style={{
          borderTop: '1px solid var(--fm-border)',
          flexShrink: 0,
        }}
      >
        <Button variant="default" onClick={onClose}>
          Annuler
        </Button>
        <Button
          loading={isSubmitting || uploading}
          disabled={!canSubmit || uploading}
          onClick={() => void handleConfirm()}
        >
          {isEdit ? 'Enregistrer' : 'Créer en brouillon'}
        </Button>
      </Group>
    </Modal>
  );
}
