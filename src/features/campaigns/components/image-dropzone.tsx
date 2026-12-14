import { useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Box, Image, Text, UnstyledButton } from '@mantine/core';
import { IconPhoto, IconX } from '@tabler/icons-react';

type Props = {
  /** Preview URL (blob: local or https remote). */
  value?: string | null;
  onSelect: (file: File | null) => void;
  onClear?: () => void;
  label?: string;
  compact?: boolean;
  hint?: ReactNode;
};

export function ImageDropzone({
  value,
  onSelect,
  onClear,
  label,
  compact,
  hint,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const h = compact ? 88 : 120;

  const pick = (file: File | undefined | null) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Image requise (JPG, PNG…)');
      return;
    }
    setError(null);
    onSelect(file);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    pick(e.dataTransfer.files?.[0]);
  };

  return (
    <Box>
      {label ? (
        <Text size="xs" fw={600} mb={4}>
          {label}
        </Text>
      ) : null}
      <Box
        pos="relative"
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={onDrop}
        onClick={() => inputRef.current?.click()}
        style={{
          height: h,
          borderRadius: 12,
          border: `2px dashed ${dragging ? 'var(--mantine-color-brand-5)' : 'var(--fm-border-strong)'}`,
          background: dragging ? 'var(--fm-brand-soft)' : value ? 'var(--fm-surface)' : 'var(--fm-surface-subtle)',
          cursor: 'pointer',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {value ? (
          <Image src={value} alt="" fit="cover" h={h} w="100%" />
        ) : (
          <Box ta="center" px="xs">
            <IconPhoto size={compact ? 22 : 28} color="var(--fm-icon)" />
            <Text size="xs" c="dimmed" mt={4}>
              Glisser ou cliquer
            </Text>
          </Box>
        )}
        {value && onClear ? (
          <UnstyledButton
            onClick={(e) => {
              e.stopPropagation();
              onClear();
            }}
            style={{
              position: 'absolute',
              top: 6,
              right: 6,
              width: 24,
              height: 24,
              borderRadius: 12,
              background: 'rgba(15,23,42,0.7)',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            aria-label="Retirer l’image"
          >
            <IconX size={14} />
          </UnstyledButton>
        ) : null}
      </Box>
      {hint ? (
        <Text size="xs" c="dimmed" mt={4}>
          {hint}
        </Text>
      ) : null}
      {error ? (
        <Text size="xs" c="red" mt={4}>
          {error}
        </Text>
      ) : null}
    </Box>
  );
}
