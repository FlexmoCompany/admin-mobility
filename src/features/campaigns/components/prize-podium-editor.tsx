import { Group, Select, Stack, Text, TextInput } from '@mantine/core';

import type { CampaignFormPrize, PrizeKind } from '../types';
import { ImageDropzone } from './image-dropzone';

/** Visual order: 2e · 1er · 3e. Data index: prizes[0]=1er, [1]=2e, [2]=3e */
const SLOTS: Array<{
  dataIndex: 0 | 1 | 2;
  rankLabel: string;
  plinthH: number;
  plinthBg: string;
  rankColor: string;
}> = [
  {
    dataIndex: 1,
    rankLabel: '2e',
    plinthH: 72,
    plinthBg: 'linear-gradient(180deg, #F8FAFC 0%, #E2E8F0 100%)',
    rankColor: '#0F172A',
  },
  {
    dataIndex: 0,
    rankLabel: '1er',
    plinthH: 108,
    plinthBg: 'linear-gradient(180deg, #4C77FF 0%, #3F6AF4 45%, #1B47C4 100%)',
    rankColor: '#FFFFFF',
  },
  {
    dataIndex: 2,
    rankLabel: '3e',
    plinthH: 56,
    plinthBg: 'linear-gradient(180deg, #F5F0D8 0%, #C5C478 100%)',
    rankColor: '#0F172A',
  },
];

type Props = {
  prizes: CampaignFormPrize[];
  previews: [string | null, string | null, string | null];
  onChange: (prizes: CampaignFormPrize[]) => void;
  onImageSelect: (index: 0 | 1 | 2, file: File | null) => void;
};

export function PrizePodiumEditor({
  prizes,
  previews,
  onChange,
  onImageSelect,
}: Props) {
  const setAt = (index: number, patch: Partial<CampaignFormPrize>) => {
    onChange(prizes.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        Trois lots pour le podium (2e · 1er · 3e).
      </Text>
      <Group align="flex-end" justify="center" gap="md" wrap="nowrap">
        {SLOTS.map((slot) => {
          const prize = prizes[slot.dataIndex] ?? {
            label: '',
            kind: 'cash' as PrizeKind,
            role: 'sponsor' as const,
            amount: '',
            imageUrl: '',
          };
          const preview =
            previews[slot.dataIndex] || prize.imageUrl || null;
          return (
            <Stack
              key={slot.rankLabel}
              gap={8}
              align="center"
              style={{ flex: 1, minWidth: 0, maxWidth: 200 }}
            >
              <ImageDropzone
                compact
                value={preview}
                onSelect={(file) => onImageSelect(slot.dataIndex, file)}
                onClear={() => onImageSelect(slot.dataIndex, null)}
              />
              <TextInput
                placeholder="Libellé du lot"
                value={prize.label}
                onChange={(e) =>
                  setAt(slot.dataIndex, { label: e.currentTarget.value })
                }
                styles={{ input: { textAlign: 'center', fontWeight: 600 } }}
                w="100%"
              />
              <Select
                data={[
                  { value: 'cash', label: 'Espèces' },
                  { value: 'voucher', label: 'Bonus carburant' },
                  { value: 'physical', label: 'Cadeau physique' },
                ]}
                value={prize.kind}
                onChange={(v) => {
                  const kind = (v as PrizeKind) || 'cash';
                  setAt(slot.dataIndex, {
                    kind,
                    ...(kind === 'physical' ? { amount: '' } : {}),
                  });
                }}
                w="100%"
                size="xs"
              />
              {prize.kind !== 'physical' ? (
                <TextInput
                  placeholder="Montant F"
                  value={prize.amount}
                  onChange={(e) =>
                    setAt(slot.dataIndex, { amount: e.currentTarget.value })
                  }
                  w="100%"
                  size="xs"
                />
              ) : null}
              <div
                style={{
                  width: '100%',
                  height: slot.plinthH,
                  borderRadius: 12,
                  background: slot.plinthBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 6px 16px rgba(15,23,42,0.12)',
                }}
              >
                <Text
                  fw={800}
                  style={{
                    fontSize: slot.dataIndex === 0 ? 28 : 22,
                    color: slot.rankColor,
                  }}
                >
                  {slot.rankLabel}
                </Text>
              </div>
            </Stack>
          );
        })}
      </Group>
    </Stack>
  );
}

/** Ensure exactly 3 podium prizes. */
export function ensureThreePrizes(prizes: CampaignFormPrize[]): CampaignFormPrize[] {
  const defaults: CampaignFormPrize[] = [
    { label: '1er lot', kind: 'physical', role: 'sponsor', amount: '', imageUrl: '' },
    { label: '2e lot', kind: 'voucher', role: 'sponsor', amount: '50000', imageUrl: '' },
    { label: '3e lot', kind: 'cash', role: 'sponsor', amount: '25000', imageUrl: '' },
  ];
  return [0, 1, 2].map((i) => ({
    ...defaults[i],
    ...prizes[i],
    role: prizes[i]?.role || 'sponsor',
    id: prizes[i]?.id,
  }));
}
